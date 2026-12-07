/* SaaSFlow previews - Audio. Each audio tool shows what it does and plays what it will sound like: the same settings
 * build a Web Audio version of the rig (js/sound/player.js) on the selected sound, or on an original demo beat. The stage
 * transport plays and pauses the sound, and a click on the stage plays from there. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2;
  var C = { wave: '#c4b5fd', hot: '#f0abfc', dim: 'rgba(196,181,253,.30)', line: 'rgba(196,181,253,.14)', text: '#ede9fe', faint: 'rgba(237,233,254,.6)', acc: '#8b5cf6', cyan: '#67e8f9' };
  var BOX = { x: 34, y: 206, w: W - 68, h: 120 };
  function L2(en, ar) { return (SF.i18n && SF.i18n.lang) === 'ar' ? ar : en; }
  function now() { return performance.now() / 1000; }
  function snd() { return SF.snd; }

  // ---------------------------------------------------------------- what the effect previews play
  // the selected sound layer's file (asked from After Effects when the selection changes), else the demo beat
  var SRC = { sig: null, info: null, req: 0 };
  var ANY = { audioReact: 1, beatPulse: 1, beatMarkers: 1, audioVisualizer: 1, autoDuck: 0 };
  function watchSrc(id, p) {
    var st = SF.app && SF.app.state;
    if (!st) { return; }
    var sig = id + '|' + (st.host.sel || []).map(function (x) { return x.i + ':' + x.n; }).join(',') + '|' + (p.source || '');
    if (sig === SRC.sig) { return; }
    SRC.sig = sig;
    var my = ++SRC.req;
    SF.host.call('query', id, { op: 'src', pick: p.source || 0, any: !!ANY[id] }).then(function (r) {
      if (my !== SRC.req) { return; }
      if (r && r.ok && r.path) {
        var key = 'file:' + r.path;
        SRC.info = { key: key, name: r.name, a: Math.max(0, num(r.at, 0)), len: num(r.len, 0) };
        snd().load({ key: key, path: r.path }).catch(function () { if (SRC.info && SRC.info.key === key) { SRC.info.bad = true; } });
      } else { SRC.info = null; }
    });
  }
  function demoSrc(kind) {
    var d = snd().demo(kind || 'beat');
    if (!d) { return null; }
    if (snd().state(d.key) === 'none') { snd().load({ key: d.key, data: d.data, sr: d.sr }); }
    var B = snd().buffer(d.key);
    return B ? { key: d.key, B: B, a: 0, d: B.duration, name: L2('Demo beat', 'إيقاع تجريبي'), demo: true, beat: d.beat } : null;
  }
  // the sound now: { key, B, a, d, name, demo }
  function srcNow() {
    var I = SRC.info;
    if (I && !I.bad) {
      var B = snd().buffer(I.key);
      if (B) { var a = Math.min(I.a, Math.max(0, B.duration - 0.05)); return { key: I.key, B: B, a: a, d: clamp(I.len || B.duration - a, 0.05, Math.min(12, B.duration - a)), name: I.name }; }
      if (snd().state(I.key) === 'load') { return null; }
    }
    return demoSrc('beat');
  }
  function srcReady() {
    return new Promise(function (res, rej) {
      var k = 0;
      (function wait() { var s = srcNow(); if (s) { res(s); } else if (++k > 200) { rej(new Error('noSound')); } else { setTimeout(wait, 50); } })();
    });
  }

  // a preview that plays: job(p) -> { dur, build(c, out, when, off) } (or a promise of one); sig(p) restarts it when settings change
  function player(id, job, sig) {
    var st = { paused: 0, dur: 1, chg: 0, chgSig: null, req: 0 };
    function begin(p, from) {
      var my = ++st.req;
      Promise.resolve(job(p)).then(function (j) {
        if (!j || my !== st.req) { return; }
        st.dur = j.dur;
        j.id = id; j.off = clamp(from, 0, Math.max(0, j.dur - 0.02)); j.sig = sig ? sig(p) : '';
        snd().start(j);
      }, function () {});
    }
    var me = {
      st: st,
      begin: begin,
      clock: function (p) {
        var t = snd().pos(id);
        if (t !== null) {
          st.paused = t;
          // a setting changed while it plays: play on from here with the new settings
          if (sig) {
            var s = sig(p);
            if (s !== snd().sig(id)) {
              if (st.chgSig !== s) { st.chgSig = s; st.chg = now(); } else if (now() - st.chg > 0.15) { st.chgSig = null; begin(p, t); }
            }
          }
          return { t: t, dur: st.dur, playing: true };
        }
        return { t: clamp(st.paused, 0, st.dur), dur: st.dur, playing: false };
      },
      transport: function (cmd, p, a) {
        var on = snd().playing(id), from = st.paused >= st.dur - 0.05 ? 0 : st.paused;
        if (cmd === 'stop') { st.req++; if (snd().current === id) { snd().stop(); } return; }
        if (cmd === 'pause') { st.req++; if (on) { st.paused = snd().pos(id) || st.paused; snd().stop(); } return; }
        if (cmd === 'play') { if (!on) { begin(p, from); } return; }
        if (cmd === 'toggle') { if (on) { st.req++; st.paused = snd().pos(id) || st.paused; snd().stop(); return false; } begin(p, from); return true; }
        if (cmd === 'restart') { st.paused = 0; begin(p, 0); return; }
        if (cmd === 'seek') { st.paused = a; if (on) { begin(p, a); } return; }
      },
      press: function (u, v, p) { st.paused = clamp(u, 0, 1) * st.dur; begin(p, st.paused); }
    };
    return me;
  }
  function plays(src, B, a, rate, fx, p, dur, extra) {
    return function (c, out, when, off) {
      var s = c.createBufferSource();
      s.buffer = B;
      s.playbackRate.value = rate || 1;
      var r = fx ? (fx(c, p, s, out, { when: when, off: off, dur: dur }) || {}) : (s.connect(out), {});
      s.start(when, a + off * (rate || 1), Math.max(0.01, (dur - off) * (rate || 1)));
      var stops = [s].concat(r.stop || []).concat((extra && extra.stop) || []);
      return { tail: r.tail || 0, stop: function () { stops.forEach(function (o) { try { o.stop(); } catch (e) {} }); } };
    };
  }

  // ---------------------------------------------------------------- drawing
  var segCache = {}, segKeys = [];
  // the wave of B between a and a + d seconds: n columns of [lo, hi], with .mx the loudest
  function seg(key, B, a, d, n) {
    var k = key + '|' + a.toFixed(3) + '|' + d.toFixed(3) + '|' + n;
    if (segCache[k]) { return segCache[k]; }
    var sr = B.sampleRate, ch = B.numberOfChannels, data = [], c, i;
    for (c = 0; c < ch; c++) { data.push(B.getChannelData(c)); }
    var i0 = Math.max(0, Math.floor(a * sr)), i1 = Math.min(B.length, Math.floor((a + d) * sr)), per = Math.max(1, (i1 - i0) / n), out = [], step = Math.max(1, Math.floor(per / 40)), mx = 0.001;
    for (var j = 0; j < n; j++) {
      var s0 = i0 + Math.floor(j * per), s1 = Math.min(i1, Math.max(s0 + 1, i0 + Math.floor((j + 1) * per))), lo = 0, hi = 0;
      for (i = s0; i < s1; i += step) { var v = 0; for (c = 0; c < ch; c++) { v += data[c][i]; } v /= ch; if (v < lo) { lo = v; } if (v > hi) { hi = v; } }
      out.push([lo, hi]); mx = Math.max(mx, -lo, hi);
    }
    out.mx = mx;
    segCache[k] = out; segKeys.push(k);
    if (segKeys.length > 40) { delete segCache[segKeys.shift()]; }
    return out;
  }
  // loudness 0..1 per column
  function envOf(cols) { return cols.map(function (q) { return Math.max(-q[0], q[1]) / cols.mx; }); }
  function track(g, b) {
    V.rr(g, b.x, b.y, b.w, b.h, 14);
    g.fillStyle = 'rgba(20,10,46,.62)'; g.fill();
    g.lineWidth = 1; g.strokeStyle = 'rgba(196,181,253,.18)'; g.stroke();
  }
  // a mirrored wave; o: { color, hot, played (0..1), gain(u), alpha, top (only the upper half) }
  function wave(g, x, y, w, h, cols, o) {
    o = o || {};
    var n = cols.length, bw = w / n, mid = y + h / 2, mx = cols.mx || 1, pl = o.played === undefined ? -1 : o.played;
    var gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, o.hot || C.hot); gr.addColorStop(1, o.color || C.wave);
    for (var i = 0; i < n; i++) {
      var u = (i + 0.5) / n, k = o.gain ? o.gain(u) : 1, lo = cols[i][0] / mx * k, hi = cols[i][1] / mx * k;
      var top = mid - Math.max(0.5, hi * h * 0.46), bot = mid - Math.min(-0.5, lo * h * 0.46);
      g.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * (u <= pl ? 1 : (pl >= 0 ? 0.55 : 0.9));
      g.fillStyle = u <= pl ? gr : (o.color || C.wave);
      g.fillRect(x + i * bw + bw * 0.15, top, Math.max(0.8, bw * 0.7), bot - top);
    }
    g.globalAlpha = 1;
  }
  function playhead(g, x, y, h, label) {
    g.save();
    g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.shadowColor = C.hot; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x, y + h + 4); g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 5, y - 9); g.lineTo(x + 5, y - 9); g.lineTo(x, y - 3); g.closePath(); g.fill();
    if (label) { txt(g, label, x, y + h + 16, 10, C.faint, 'center'); }
    g.restore();
  }
  function txt(g, s, x, y, size, color, align, weight) {
    g.font = V.font(size, weight || 600, s);
    g.fillStyle = color || C.text; g.textAlign = align || 'left'; g.textBaseline = 'middle';
    g.direction = V.isRTL(s) ? 'rtl' : 'ltr';
    g.fillText(s, x, y);
    g.direction = 'ltr';
  }
  function pill(g, s, x, y, on) {
    g.font = V.font(10.5, 700, s);
    var w = g.measureText(s).width + 22;
    V.rr(g, x - w / 2, y - 11, w, 22, 11);
    g.fillStyle = on ? 'rgba(139,92,246,.85)' : 'rgba(20,10,46,.75)'; g.fill();
    g.lineWidth = 1; g.strokeStyle = 'rgba(196,181,253,.35)'; g.stroke();
    txt(g, s, x, y + 0.5, 10.5, '#fff', 'center', 700);
  }
  function fmtT(t) { return t.toFixed(t < 10 ? 2 : 1) + 's'; }
  // the stage's lower track: the sound's wave (cols) with the playhead; returns the box
  function lower(g, env, cols, ck, name, o) {
    o = o || {};
    var b = o.box || BOX, pad = 14;
    track(g, b);
    if (name) { txt(g, '♪ ' + name, b.x + pad, b.y + 14, 10.5, C.faint); }
    if (!cols) { txt(g, L2('Loading the sound…', 'جاري تحميل الصوت…'), b.x + b.w / 2, b.y + b.h / 2, 11, C.faint, 'center'); return b; }
    var x = b.x + pad, y = b.y + 26, w = b.w - pad * 2, h = b.h - 40, f = ck && ck.dur ? ck.t / ck.dur : 0;
    if (o.under) { o.under(x, y, w, h); }
    wave(g, x, y, w, h, cols, { played: ck && (ck.playing || ck.t > 0) ? f : -1, gain: o.gain, color: o.color });
    if (o.over) { o.over(x, y, w, h); }
    if (ck && (ck.playing || ck.t > 0)) { playhead(g, x + w * f, y, h); }
    return { x: x, y: y, w: w, h: h };
  }
  function playHint(g, ck, y) {
    if (ck && ck.playing) { return; }
    pill(g, '▶  ' + L2('Click to listen', 'انقر للاستماع'), W / 2, y === undefined ? H - 16 : y, false);
  }
  // frequency response of a filter chain: list of [type, f, q, gainDb], dB at n log-spaced frequencies (20 Hz .. 20 kHz)
  var respCache = {};
  var FREQS = (function () { var a = new Float32Array(160); for (var i = 0; i < 160; i++) { a[i] = 20 * Math.pow(1000, i / 159); } return a; })();
  function response(list) {
    var key = JSON.stringify(list);
    if (respCache[key]) { return respCache[key]; }
    var c = snd().ac(), out = new Float32Array(160);
    if (c) {
      var mag = new Float32Array(160), ph = new Float32Array(160);
      list.forEach(function (f) {
        var b = c.createBiquadFilter();
        b.type = f[0]; b.frequency.value = clamp(f[1], 10, 22000);
        if (f[2] !== null && f[2] !== undefined) { b.Q.value = f[2]; }
        if (f[3] !== undefined) { b.gain.value = f[3]; }
        b.getFrequencyResponse(FREQS, mag, ph);
        for (var i = 0; i < 160; i++) { out[i] += 20 * Math.log(Math.max(1e-5, mag[i])) / Math.LN10; }
      });
    }
    var ks = Object.keys(respCache);
    if (ks.length > 30) { delete respCache[ks[0]]; }
    respCache[key] = out;
    return out;
  }
  function eqGraph(g, b, list, label) {
    track(g, b);
    var x = b.x + 34, y = b.y + 14, w = b.w - 48, h = b.h - 34, R = 24;
    var Y = function (db) { return y + h / 2 - clamp(db, -R, R) / R * (h / 2); };
    g.lineWidth = 1; g.strokeStyle = C.line;
    [-12, 0, 12].forEach(function (db) { g.beginPath(); g.moveTo(x, Y(db)); g.lineTo(x + w, Y(db)); g.stroke(); txt(g, (db > 0 ? '+' : '') + db, x - 8, Y(db), 9, C.faint, 'right'); });
    [100, 1000, 10000].forEach(function (f) {
      var xx = x + Math.log(f / 20) / Math.log(1000) * w;
      g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke();
      txt(g, f >= 1000 ? (f / 1000) + 'k' : String(f), xx, y + h + 10, 9, C.faint, 'center');
    });
    var r = response(list);
    g.beginPath();
    for (var i = 0; i < 160; i++) { var xx2 = x + i / 159 * w, yy = Y(r[i]); if (i) { g.lineTo(xx2, yy); } else { g.moveTo(xx2, yy); } }
    var stroke = g.createLinearGradient(x, 0, x + w, 0); stroke.addColorStop(0, C.acc); stroke.addColorStop(1, C.hot);
    g.save();
    g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath();
    var fill = g.createLinearGradient(0, y, 0, y + h); fill.addColorStop(0, 'rgba(240,171,252,.28)'); fill.addColorStop(1, 'rgba(139,92,246,0)');
    g.fillStyle = fill; g.fill();
    g.restore();
    g.beginPath();
    for (i = 0; i < 160; i++) { var x3 = x + i / 159 * w, y3 = Y(r[i]); if (i) { g.lineTo(x3, y3); } else { g.moveTo(x3, y3); } }
    g.strokeStyle = stroke; g.lineWidth = 2.6; g.lineJoin = 'round'; g.shadowColor = C.hot; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0;
    if (label) { txt(g, label, b.x + b.w - 12, b.y + 14, 10.5, C.faint, 'right'); }
  }
  var TOP = { x: 34, y: 26, w: W - 68, h: 166 };

  // the standard effect preview: the selected sound or the demo beat through the effect
  function fxPlayer(id, opt) {
    opt = opt || {};
    return player(id, function (p) {
      return srcReady().then(function (s) {
        var B = opt.reverse ? snd().reversed(s.key) : s.B, a = opt.reverse ? Math.max(0, B.duration - s.a - s.d) : s.a;
        var rate = opt.rate ? opt.rate(p, s) : 1, dur = s.d / rate;
        return { dur: dur, build: plays(s, B, a, rate, snd().fx[id], p, dur) };
      });
    }, function (p) { var o = {}, s = srcNow(); Object.keys(p).forEach(function (k) { if (k !== 'mb' && k !== 'mbAmount') { o[k] = p[k]; } }); return JSON.stringify(o) + (s ? s.key : ''); });
  }
  // registers a preview whose time is the sound's (clock + transport + click)
  function audioPv(id, pl, draw, hint) {
    P[id] = {
      clock: function (p, env) { if (SRC_TOOLS[id]) { watchSrc(id, p); } return pl.clock(p); },
      transport: pl.transport, press: pl.press,
      hint: hint || ['Play or click the preview to hear it', 'شغّل أو انقر على المعاينة لتسمعها'],
      draw: function (g, env) { draw(g, env, pl.clock(env.p)); }
    };
    return P[id];
  }
  var SRC_TOOLS = {};
  ['audioReverb', 'audioEcho', 'audioRadio', 'audioMuffle', 'audioEQ', 'audioReverse', 'audioChorus', 'audioTremolo', 'audioFade', 'audioCrossfade', 'audioPan', 'audioSpeed',
    'audioReact', 'beatPulse', 'beatMarkers', 'audioVisualizer', 'autoDuck'].forEach(function (id) { SRC_TOOLS[id] = 1; });
  function colsNow(n, rev) {
    var s = srcNow();
    if (!s) { return { s: null, cols: null }; }
    var cols = seg(s.key, s.B, s.a, s.d, n || 220);
    if (rev) { var r = cols.slice().reverse(); r.mx = cols.mx; cols = r; }
    return { s: s, cols: cols };
  }

  // ---------------------------------------------------------------- library and designer
  function bigWave(g, env, ck, cols, title, sub) {
    env.backdrop(g, false);
    var b = { x: 30, y: 58, w: W - 60, h: 236 };
    track(g, b);
    txt(g, title, b.x + 18, b.y - 26, 17, C.text, 'left', 700);
    if (sub) { txt(g, sub, b.x + 18, b.y - 8, 10.5, C.faint); }
    if (!cols) { txt(g, L2('Pick a sound', 'اختر صوتًا'), W / 2, b.y + b.h / 2, 13, C.faint, 'center'); return; }
    var x = b.x + 16, y = b.y + 18, w = b.w - 32, h = b.h - 46, f = ck.dur ? ck.t / ck.dur : 0;
    g.strokeStyle = C.line; g.lineWidth = 1;
    for (var k = 0; k <= 4; k++) { var xx = x + w * k / 4; g.beginPath(); g.moveTo(xx, y + h + 6); g.lineTo(xx, y + h + 11); g.stroke(); txt(g, fmtT(ck.dur * k / 4), xx, y + h + 20, 9, C.faint, 'center'); }
    g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    wave(g, x, y, w, h, cols, { played: ck.playing || ck.t > 0 ? f : -1 });
    if (ck.playing || ck.t > 0) { playhead(g, x + w * f, y, h, fmtT(ck.t)); }
    playHint(g, ck, b.y + b.h + 34);
  }
  var lib = player('lib', function (p) {
    var e = SF.sndLib && SF.sndLib.sel;
    if (!e) { return null; }
    return snd().load(SF.sndLib.srcOf(e)).then(function (B) {
      if (!e.dur) { e.dur = Math.round(B.duration * 100) / 100; }
      return { dur: B.duration, build: plays(null, B, 0, 1, null, p, B.duration) };
    }, function () { var api = SF.sndLib.api; if (api) { api.toast('warn', L2('This file can’t be previewed here, but it can still be added.', 'لا يمكن معاينة هذا الملف هنا، لكن يمكن إضافته.')); } return null; });
  });
  P.soundLibrary = {
    clock: function (p) {
      var e = SF.sndLib && SF.sndLib.sel, ck = lib.clock(p);
      if (e && !ck.playing) { var B = snd().buffer(e.key); ck.dur = B ? B.duration : (e.dur || 1); lib.st.dur = ck.dur; ck.t = Math.min(ck.t, ck.dur); }
      if (e && lib.st.key !== e.key) { lib.st.key = e.key; lib.st.paused = 0; ck.t = 0; }
      return ck;
    },
    transport: lib.transport, press: lib.press,
    hint: ['Play or click the wave to listen', 'شغّل أو انقر على الموجة للاستماع'],
    draw: function (g, env) {
      var e = SF.sndLib && SF.sndLib.sel, ck = P.soundLibrary.clock(env.p), cols = null;
      if (e) {
        var B = snd().buffer(e.key);
        if (B) { cols = seg(e.key, B, 0, B.duration, 180); }
        else if (e.pk) { cols = e.pk.map(function (v) { return [-v / 99, v / 99]; }); cols.mx = 1; }
        else if (snd().state(e.key) === 'none') { snd().load(SF.sndLib.srcOf(e)).catch(function () {}); }
      }
      bigWave(g, env, ck, cols, e ? e.name : L2('Sound Library', 'مكتبة الأصوات'), e ? [e.sub || '', e.dur ? fmtT(e.dur) : ''].filter(Boolean).join(' · ') : '');
    }
  };
  var desAuto = { sig: null, at: 0, last: 0, pend: false };
  var des = player('des', function (p) {
    var r = SF.sndDes && SF.sndDes.render(p);
    if (!r) { return null; }
    return snd().load(r).then(function (B) { return { dur: B.duration, build: plays(null, B, 0, 1, null, p, B.duration) }; });
  });
  P.soundDesigner = {
    clock: function (p) {
      var r = SF.sndDes && SF.sndDes.render(p), ck = des.clock(p);
      if (r && !ck.playing) { ck.dur = r.data.length / r.sr; des.st.dur = ck.dur; ck.t = Math.min(ck.t, ck.dur); }
      // play on change: when the settings settle (not when the tool opens)
      var s = SF.sndDes ? SF.sndDes.sig(p) : '', tt = now();
      if (tt - desAuto.last > 0.6) { desAuto.sig = s; desAuto.pend = false; }
      desAuto.last = tt;
      if (s !== desAuto.sig) { desAuto.sig = s; desAuto.at = tt; desAuto.pend = true; }
      if (desAuto.pend && tt - desAuto.at > 0.3) { desAuto.pend = false; if (SF.sndDes.auto && snd().sig('des') !== s) { des.begin(p, 0); } }
      return ck;
    },
    transport: des.transport, press: des.press,
    hint: ['Play or click the wave to listen', 'شغّل أو انقر على الموجة للاستماع'],
    draw: function (g, env) {
      var p = env.p, r = SF.sndDes && SF.sndDes.render(p), ck = P.soundDesigner.clock(p), cols = null;
      if (r) {
        if (snd().state(r.key) === 'none') { snd().load(r); }
        var B = snd().buffer(r.key);
        if (B) { cols = seg(r.key, B, 0, B.duration, 180); }
      }
      var kinds = (SF.tools.meta.soundDesigner.extras[0].items || []).filter(function (t) { return t[0] === p.kind; })[0];
      bigWave(g, env, ck, cols, kinds ? L2(kinds[1], kinds[2]) : L2('Sound', 'صوت'),
        [fmtT(num(p.len, 1)), (num(p.pitch, 0) > 0 ? '+' : '') + Math.round(num(p.pitch, 0)) + ' st', L2('take ', 'نسخة ') + Math.round(num(p.seed, 1))].join(' · '));
    }
  };

  // ---------------------------------------------------------------- tone
  var CHORD = { one: [1], fifth: [1, 1.4983, 2], major: [1, 1.2599, 1.4983, 2], minor: [1, 1.1892, 1.4983, 2], oct: [0.5, 1, 2] };
  function toneGate(p, t, dur) {
    var e = Math.max(0.001, num(p.edge, 8) / 1000), g = clamp(t / e, 0, 1) * clamp((dur - t) / e, 0, 1);
    if (p.pattern === 'beep') { var per = 1 / Math.max(0.1, num(p.rate, 4)), ph = (t % per) / per * per, on = per / 2; g *= clamp(ph / e, 0, 1) * clamp((on - ph) / e, 0, 1); }
    return g;
  }
  function waveFn(w, x) {
    var ph = x - Math.floor(x);
    if (w === 'tri') { return 1 - 4 * Math.abs(ph - 0.5); }
    if (w === 'saw') { return 2 * ph - 1; }
    if (w === 'square') { return ph < 0.5 ? 1 : -1; }
    return Math.sin(ph * TAU);
  }
  var tone = player('toneGen', function (p) {
    var dur = clamp(num(p.length, 1), 0.2, 8);
    return {
      dur: dur,
      build: function (c, out, when, off) {
        var ratios = CHORD[p.chord] || [1], G = c.createGain(), oscs = [], f = num(p.freq, 1000), lv = num(p.level, 30) / 100 * 0.5 / Math.sqrt(ratios.length);
        ratios.forEach(function (r) { var o = c.createOscillator(); o.type = { sine: 'sine', tri: 'triangle', saw: 'sawtooth', square: 'square' }[p.wave] || 'sine'; o.frequency.value = clamp(f * r, 10, 20000); o.connect(G); o.start(when); oscs.push(o); });
        G.gain.value = 0;
        snd().curveAt(G.gain, function (u) { return lv * toneGate(p, off + u * (dur - off), dur); }, when, dur - off, 2048);
        G.connect(out);
        return { stop: function () { oscs.forEach(function (o) { try { o.stop(); } catch (e) {} }); } };
      }
    };
  }, function (p) { return [p.wave, p.freq, p.chord, p.level, p.pattern, p.rate, p.edge, p.length].join('|'); });
  P.toneGen = {
    clock: function (p) { var ck = tone.clock(p); if (!ck.playing) { ck.dur = clamp(num(p.length, 1), 0.2, 8); tone.st.dur = ck.dur; } return ck; },
    transport: tone.transport, press: tone.press, hint: ['Play or click the preview to hear it', 'شغّل أو انقر على المعاينة لتسمعها'],
    draw: function (g, env) {
      var p = env.p, ck = P.toneGen.clock(p), ratios = CHORD[p.chord] || [1], f = num(p.freq, 1000);
      env.backdrop(g, false);
      track(g, TOP);
      // an oscilloscope: a few cycles of the chord
      var x = TOP.x + 16, y = TOP.y + 20, w = TOP.w - 32, h = TOP.h - 40, cyc = 3, ph = env.now * 0.6;
      g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
      g.beginPath();
      for (var i = 0; i <= 300; i++) {
        var u = i / 300, v = 0;
        ratios.forEach(function (r) { v += waveFn(p.wave, (u * cyc + ph) * r); });
        v /= ratios.length;
        var yy = y + h / 2 - v * h * 0.42 * (0.3 + num(p.level, 30) / 100 * 0.7);
        if (i) { g.lineTo(x + u * w, yy); } else { g.moveTo(x + u * w, yy); }
      }
      var gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, C.acc); gr.addColorStop(1, C.hot);
      g.strokeStyle = gr; g.lineWidth = 2.6; g.shadowColor = C.hot; g.shadowBlur = 10; g.stroke(); g.shadowBlur = 0;
      txt(g, Math.round(f) + ' Hz', TOP.x + TOP.w - 14, TOP.y + 16, 11, C.faint, 'right', 700);
      // the beep pattern over the layer's length
      var b = BOX, bx = b.x + 14, by = b.y + 30, bw = b.w - 28, bh = b.h - 50, dur = ck.dur;
      track(g, b);
      txt(g, L2('Pattern', 'النمط') + ' · ' + fmtT(dur), b.x + 14, b.y + 14, 10.5, C.faint);
      g.beginPath();
      for (i = 0; i <= 400; i++) { var t = i / 400 * dur, gg = toneGate(p, t, dur); var xx = bx + i / 400 * bw, y2 = by + bh - gg * bh; if (i) { g.lineTo(xx, y2); } else { g.moveTo(xx, y2); } }
      g.lineTo(bx + bw, by + bh); g.lineTo(bx, by + bh); g.closePath();
      g.fillStyle = 'rgba(167,139,250,.35)'; g.fill(); g.strokeStyle = C.wave; g.lineWidth = 1.5; g.stroke();
      if (ck.playing || ck.t > 0) { playhead(g, bx + bw * ck.t / dur, by, bh); }
      playHint(g, ck);
    }
  };

  // ---------------------------------------------------------------- effects
  function wetTail(env0, k) { var out = [], v = 0; env0.forEach(function (e) { v = Math.max(e, v * k); out.push(v); }); return out; }
  var rev = fxPlayer('audioReverb');
  audioPv('audioReverb', rev, function (g, env, ck) {
    var p = env.p, sec = num(p.time, 900) / 1000, dec = num(p.decay, 40) / 100, br = num(p.brightness, 30) / 100, dif = num(p.diffusion, 70) / 100;
    env.backdrop(g, false);
    track(g, TOP);
    // the room's answer to a clap: early reflections, then the decaying tail
    var x = TOP.x + 16, y = TOP.y + 30, w = TOP.w - 32, h = TOP.h - 48, span = 5;
    txt(g, L2('Room response', 'استجابة المكان'), TOP.x + 14, TOP.y + 14, 10.5, C.faint);
    txt(g, sec.toFixed(1) + 's', TOP.x + TOP.w - 14, TOP.y + 14, 11, C.faint, 'right', 700);
    var col = V.css(V.mixRGB([139, 92, 246], [240, 171, 252], br), 0.9), n = Math.round(60 + dif * 220);
    g.fillStyle = col;
    for (var i = 0; i < n; i++) {
      var tt = Math.pow(V.rnd(i * 3.1 + 1), 1.4) * sec * 1.4, e = Math.pow(Math.max(0, 1 - tt / (sec * 1.4)), 1.2 + dec * 5);
      var hh = h * e * (0.35 + 0.65 * V.rnd(i * 7.7)) * num(p.wet, 25) / 100 * 1.8;
      g.globalAlpha = 0.35 + 0.65 * e;
      g.fillRect(x + tt / span * w, y + h - hh, 1.6, hh);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.fillRect(x, y + h - h * num(p.dry, 85) / 100, 3, h * num(p.dry, 85) / 100);
    g.strokeStyle = C.line; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.stroke();
    var c = colsNow(220);
    lower(g, env, c.cols, ck, c.s && c.s.name, {
      gain: function () { return num(p.dry, 85) / 100; },
      under: function (bx, by, bw, bh) {
        if (!c.cols) { return; }
        var en = envOf(c.cols), k = Math.exp(-(c.s.d / c.cols.length) / Math.max(0.05, sec * (0.25 + dec * 0.5))), tail = wetTail(en, k), wv = num(p.wet, 25) / 100 * 1.6;
        g.beginPath(); g.moveTo(bx, by + bh / 2);
        tail.forEach(function (v, j) { g.lineTo(bx + (j + 0.5) / tail.length * bw, by + bh / 2 - Math.min(1, v * wv) * bh * 0.46); });
        for (var j = tail.length - 1; j >= 0; j--) { g.lineTo(bx + (j + 0.5) / tail.length * bw, by + bh / 2 + Math.min(1, tail[j] * wv) * bh * 0.46); }
        g.closePath(); g.fillStyle = V.css(V.mixRGB([109, 40, 217], [240, 171, 252], br), 0.35); g.fill();
      }
    });
    playHint(g, ck);
  });
  var echo = fxPlayer('audioEcho');
  audioPv('audioEcho', echo, function (g, env, ck) {
    var p = env.p, d = p.sync === 'bpm' ? snd().beatSec(p) : num(p.time, 320) / 1000, fb = clamp(num(p.feedback, 35) / 100, 0, 0.95), am = num(p.amount, 50) / 100 * num(p.wet, 45) / 100 * 1.4;
    env.backdrop(g, false);
    track(g, TOP);
    txt(g, L2('Echoes', 'التكرارات'), TOP.x + 14, TOP.y + 14, 10.5, C.faint);
    txt(g, Math.round(d * 1000) + ' ms' + (p.sync === 'bpm' ? ' · ' + Math.round(num(p.bpm, 120)) + ' BPM' : ''), TOP.x + TOP.w - 14, TOP.y + 14, 11, C.faint, 'right', 700);
    var x = TOP.x + 22, y = TOP.y + 32, w = TOP.w - 44, h = TOP.h - 52, span = Math.max(1.2, d * 8), v = am;
    g.fillStyle = '#fff'; g.fillRect(x, y + h - h * num(p.dry, 90) / 100, 5, h * num(p.dry, 90) / 100);
    for (var k = 1; k < 40 && k * d < span; k++) {
      var hh = h * clamp(v, 0, 1);
      g.fillStyle = V.css(V.mixRGB([240, 171, 252], [139, 92, 246], k / 10), 0.9);
      g.fillRect(x + k * d / span * w, y + h - hh, 5, hh);
      v *= fb;
      if (v < 0.01) { break; }
    }
    g.strokeStyle = C.line; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.stroke();
    var c = colsNow(220);
    lower(g, env, c.cols, ck, c.s && c.s.name, {
      gain: function () { return num(p.dry, 90) / 100; },
      under: function (bx, by, bw, bh) {
        if (!c.cols) { return; }
        var en = envOf(c.cols), n = en.length, sh = Math.max(1, Math.round(d / c.s.d * n)), out = [];
        for (var i = 0; i < n; i++) { var s = 0, g0 = am; for (var j = 1; j < 30 && i - j * sh >= 0; j++) { s += en[i - j * sh] * g0; g0 *= fb; } out.push(s); }
        g.beginPath(); g.moveTo(bx, by + bh / 2);
        out.forEach(function (vv, i2) { g.lineTo(bx + (i2 + 0.5) / n * bw, by + bh / 2 - Math.min(1, vv) * bh * 0.46); });
        for (var i3 = n - 1; i3 >= 0; i3--) { g.lineTo(bx + (i3 + 0.5) / n * bw, by + bh / 2 + Math.min(1, out[i3]) * bh * 0.46); }
        g.closePath(); g.fillStyle = 'rgba(240,171,252,.28)'; g.fill();
      }
    });
    playHint(g, ck);
  });
  function filterFx(id, list, label, dec) {
    var pl = fxPlayer(id);
    audioPv(id, pl, function (g, env, ck) {
      env.backdrop(g, false);
      eqGraph(g, TOP, list(env.p, ck), label(env.p));
      var c = colsNow(220);
      lower(g, env, c.cols, ck, c.s && c.s.name, dec ? dec(env.p) : null);
      playHint(g, ck);
    });
  }
  filterFx('audioRadio', function (p) {
    return [['highpass', num(p.low, 450), 1.1], ['lowpass', num(p.high, 3400), 1.1], ['lowshelf', 260, null, num(p.body, -20) * 0.12], ['highshelf', 2400, null, num(p.bite, 25) * 0.12]];
  }, function (p) { return Math.round(num(p.low, 450)) + ' – ' + Math.round(num(p.high, 3400)) + ' Hz'; }, function (p) {
    return { gain: function (u) { return 0.75 + 0.25 * Math.sin(u * 90); } };
  });
  function muffleAt(p, t, dur) {
    var f0 = num(p.cutoff, 500), mt = Math.max(0.05, num(p.moveTime, 1.5)), u;
    if (p.move === 'open') { u = clamp(t / mt, 0, 1); } else if (p.move === 'close') { u = clamp(1 - (t - (dur - mt)) / mt, 0, 1); } else { return f0; }
    return f0 * Math.pow(20000 / f0, u * u * (3 - 2 * u));
  }
  filterFx('audioMuffle', function (p, ck) {
    return [['lowpass', muffleAt(p, ck.t, ck.dur), 0.9], ['lowshelf', 220, null, num(p.bass, 20) * 0.12]];
  }, function (p) { return Math.round(num(p.cutoff, 500)) + ' Hz' + (p.move === 'open' ? ' ↗' : (p.move === 'close' ? ' ↘' : '')); });
  filterFx('audioEQ', function (p) {
    var l = [['lowshelf', 200, null, num(p.bass, 0) * 0.12], ['highshelf', 3200, null, num(p.treble, 0) * 0.12]];
    if (p.rumble !== false) { l.push(['highpass', num(p.rumbleHz, 80), 0.7]); }
    if (p.hiss) { l.push(['lowpass', num(p.hissHz, 12000), 0.7]); }
    return l;
  }, function (p) { return L2('Bass ', 'باص ') + Math.round(num(p.bass, 0)) + ' · ' + L2('Treble ', 'حدّة ') + Math.round(num(p.treble, 0)); });

  var revP = fxPlayer('audioReverse', { reverse: true });
  audioPv('audioReverse', revP, function (g, env, ck) {
    env.backdrop(g, false);
    var c0 = colsNow(220), c1 = colsNow(220, true);
    track(g, TOP);
    txt(g, L2('Before', 'قبل'), TOP.x + 14, TOP.y + 14, 10.5, C.faint);
    if (c0.cols) { wave(g, TOP.x + 14, TOP.y + 26, TOP.w - 28, TOP.h - 40, c0.cols, { color: 'rgba(196,181,253,.45)', alpha: 0.8 }); }
    // the arrow back
    g.save(); g.strokeStyle = C.hot; g.lineWidth = 2.4; g.lineCap = 'round';
    var ay = TOP.y + TOP.h + 7;
    g.beginPath(); g.moveTo(W * 0.62, ay); g.lineTo(W * 0.38, ay); g.moveTo(W * 0.38 + 8, ay - 5); g.lineTo(W * 0.38, ay); g.lineTo(W * 0.38 + 8, ay + 5); g.stroke(); g.restore();
    lower(g, env, c1.cols, ck, (c1.s && c1.s.name) ? c1.s.name + (env.p.swap ? '  ·  L ⇄ R' : '') : '');
    playHint(g, ck);
  });
  var cho = fxPlayer('audioChorus');
  audioPv('audioChorus', cho, function (g, env, ck) {
    var p = env.p, n = clamp(Math.round(num(p.voices, 3)), 1, 8), rate = num(p.rate, 0.8), depth = num(p.depth, 45) / 100, sep = num(p.sep, 18);
    env.backdrop(g, false);
    track(g, TOP);
    txt(g, n + ' ' + L2(n === 1 ? 'voice' : 'voices', 'أصوات'), TOP.x + 14, TOP.y + 14, 10.5, C.faint);
    var x = TOP.x + 16, w = TOP.w - 32, cy = TOP.y + TOP.h / 2 + 8, t = env.now;
    for (var k = -1; k < n; k++) {
      var off = k < 0 ? 0 : (sep / 60) * (k + 1) / n * 0.6 + depth * 0.25 * Math.sin(t * TAU * rate * (1 + k * num(p.phase, 30) / 100 * 0.37) + k);
      var yo = k < 0 ? 0 : (p.stereo === false ? 0 : (k % 2 ? -1 : 1) * (10 + k * 4));
      g.beginPath();
      for (var i = 0; i <= 200; i++) { var u = i / 200, v = Math.sin((u * 5 - off) * TAU) * Math.sin(u * Math.PI); var yy = cy + yo - v * 40 * (k < 0 ? 1 : 0.8); if (i) { g.lineTo(x + u * w, yy); } else { g.moveTo(x + u * w, yy); } }
      g.strokeStyle = k < 0 ? '#fff' : V.css(V.mixRGB([240, 171, 252], [139, 92, 246], (k + 1) / n), p.invert ? 0.45 : 0.65);
      g.lineWidth = k < 0 ? 2.4 : 1.6;
      if (p.invert && k >= 0) { g.setLineDash([5, 4]); }
      g.stroke(); g.setLineDash([]);
    }
    var c = colsNow(220);
    lower(g, env, c.cols, ck, c.s && c.s.name);
    playHint(g, ck);
  });
  var tre = fxPlayer('audioTremolo');
  audioPv('audioTremolo', tre, function (g, env, ck) {
    var p = env.p, hz = p.sync === 'bpm' ? 1 / snd().beatSec(p) : num(p.rate, 6), amp = num(p.amp, 70) / 100, pit = num(p.pitch, 0) / 100;
    var lfoV = function (t) { var x = t * hz; return p.shape === 'tri' ? 1 - 4 * Math.abs(x - Math.floor(x) - 0.5) : Math.sin(x * TAU); };
    env.backdrop(g, false);
    track(g, TOP);
    txt(g, hz.toFixed(hz < 10 ? 1 : 0) + ' Hz', TOP.x + TOP.w - 14, TOP.y + 14, 11, C.faint, 'right', 700);
    txt(g, L2('Volume and pitch wobble', 'تذبذب المستوى والحدّة'), TOP.x + 14, TOP.y + 14, 10.5, C.faint);
    var x = TOP.x + 16, w = TOP.w - 32, cy = TOP.y + TOP.h / 2 + 8, span = 2;
    g.beginPath();
    for (var i = 0; i <= 600; i++) {
      var u = i / 600, t = u * span, a = 1 - amp / 2 + amp / 2 * lfoV(t), fr = 9 * (1 + pit * 0.15 * lfoV(t + 0.25 / hz));
      var yy = cy - Math.sin(u * span * fr * TAU) * 48 * a;
      if (i) { g.lineTo(x + u * w, yy); } else { g.moveTo(x + u * w, yy); }
    }
    g.strokeStyle = C.wave; g.lineWidth = 1.4; g.stroke();
    g.beginPath();
    for (i = 0; i <= 200; i++) { var u2 = i / 200, a2 = 1 - amp / 2 + amp / 2 * lfoV(u2 * span); var y2 = cy - 52 * a2; if (i) { g.lineTo(x + u2 * w, y2); } else { g.moveTo(x + u2 * w, y2); } }
    g.strokeStyle = C.hot; g.lineWidth = 2.4; g.shadowColor = C.hot; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0;
    var c = colsNow(220);
    lower(g, env, c.cols, ck, c.s && c.s.name, { gain: function (u) { var t = u * (c.s ? c.s.d : 1); return 1 - amp / 2 + amp / 2 * lfoV(t); } });
    playHint(g, ck);
  });
  var fade = fxPlayer('audioFade');
  audioPv('audioFade', fade, function (g, env, ck) {
    var p = env.p, c = colsNow(240), d = c.s ? c.s.d : 4, fi = num(p.fin, 0.5), fo = num(p.fout, 1), dep = num(p.depth, 100) / 100;
    var gf = function (u) { var t = u * d, a = fi > 0 ? snd().fadeCurve(t / fi, p.curve) : 1, b = fo > 0 ? snd().fadeCurve((d - t) / fo, p.curve) : 1; return 1 - dep * (1 - a * b); };
    env.backdrop(g, false);
    var b = { x: 34, y: 40, w: W - 68, h: 270 };
    var r = lower(g, env, c.cols, ck, c.s && c.s.name, { box: b, gain: gf });
    if (c.cols) {
      g.beginPath();
      for (var i = 0; i <= 300; i++) { var u = i / 300, yy = r.y + r.h / 2 - gf(u) * r.h * 0.48; if (i) { g.lineTo(r.x + u * r.w, yy); } else { g.moveTo(r.x + u * r.w, yy); } }
      g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.shadowColor = C.hot; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0;
      [[fi, 0, L2('in ', 'ظهور ') + fi.toFixed(2) + 's'], [fo, 1, L2('out ', 'اختفاء ') + fo.toFixed(2) + 's']].forEach(function (q) {
        var xx = q[1] ? r.x + r.w * (1 - q[0] / d) : r.x + r.w * q[0] / d;
        g.fillStyle = C.hot; g.beginPath(); g.arc(xx, r.y + r.h / 2 - gf(q[1] ? 1 - q[0] / d : q[0] / d) * r.h * 0.48, 5, 0, TAU); g.fill();
        txt(g, q[2], clamp(xx, r.x + 40, r.x + r.w - 40), r.y - 8, 10, C.faint, 'center', 700);
      });
    }
    playHint(g, ck);
  });

  // crossfade: the demo beat into the demo pad (or your sound into the pad)
  var xf = player('audioCrossfade', function (p) {
    return srcReady().then(function (s) {
      var B2s = demoSrc('pad');
      if (!B2s) { return null; }
      var len = clamp(num(p.length, 1), 0.1, Math.min(4, s.d * 0.8)), dA = Math.min(s.d, 6), dB = Math.min(B2s.d, 6), dur = dA + dB - len, cv = p.curve;
      return {
        dur: dur,
        build: function (c, out, when, off) {
          var ga = c.createGain(), gb = c.createGain(), A = c.createBufferSource(), Bn = c.createBufferSource();
          A.buffer = s.B; Bn.buffer = B2s.B;
          A.connect(ga); Bn.connect(gb); ga.connect(out); gb.connect(out);
          var xs = dA - len;
          var fA = function (t) { return t < xs ? 1 : (cv === 'power' ? Math.cos(clamp((t - xs) / len, 0, 1) * Math.PI / 2) : 1 - snd().fadeCurve((t - xs) / len, cv === 's' ? 's' : 'linear')); };
          var fB = function (t) { return t < xs ? 0 : (cv === 'power' ? Math.sin(clamp((t - xs) / len, 0, 1) * Math.PI / 2) : snd().fadeCurve((t - xs) / len, cv === 's' ? 's' : 'linear')); };
          var rest = dur - off;
          snd().curveAt(ga.gain, function (u) { return fA(off + u * rest); }, when, rest, 256);
          snd().curveAt(gb.gain, function (u) { return fB(off + u * rest); }, when, rest, 256);
          if (off < dA) { A.start(when, s.a + off, dA - off); }
          if (off < xs) { Bn.start(when + (xs - off), 0, dB); } else { Bn.start(when, off - xs, Math.max(0.01, dB - (off - xs))); }
          return { stop: function () { [A, Bn].forEach(function (o) { try { o.stop(); } catch (e) {} }); } };
        }
      };
    });
  }, function (p) { return [p.length, p.curve].join('|'); });
  audioPv('audioCrossfade', xf, function (g, env, ck) {
    var p = env.p, s = srcNow(), s2 = demoSrc('pad');
    env.backdrop(g, false);
    var b = { x: 34, y: 34, w: W - 68, h: 280 };
    track(g, b);
    if (!s || !s2) { playHint(g, ck); return; }
    var len = clamp(num(p.length, 1), 0.1, Math.min(4, s.d * 0.8)), dA = Math.min(s.d, 6), dB = Math.min(s2.d, 6), dur = dA + dB - len, xs = dA - len;
    var x = b.x + 16, w = b.w - 32, X = function (t) { return x + t / dur * w; };
    var laneA = { y: b.y + 30, h: 86 }, laneB = { y: b.y + 150, h: 86 };
    txt(g, '♪ ' + s.name, X(0), laneA.y - 12, 10.5, C.faint);
    txt(g, '♪ ' + L2('Demo pad', 'لحن تجريبي'), X(xs), laneB.y - 12, 10.5, C.faint);
    var cv = p.curve, fa = function (t) { return t < xs ? 1 : (cv === 'power' ? Math.cos(clamp((t - xs) / len, 0, 1) * Math.PI / 2) : 1 - snd().fadeCurve((t - xs) / len, cv === 's' ? 's' : 'linear')); };
    var fb = function (t) { return t < xs ? 0 : (cv === 'power' ? Math.sin(clamp((t - xs) / len, 0, 1) * Math.PI / 2) : snd().fadeCurve((t - xs) / len, cv === 's' ? 's' : 'linear')); };
    wave(g, X(0), laneA.y, X(dA) - X(0), laneA.h, seg(s.key, s.B, s.a, dA, 150), { gain: function (u) { return fa(u * dA); }, color: C.wave });
    wave(g, X(xs), laneB.y, X(dur) - X(xs), laneB.h, seg(s2.key, s2.B, 0, dB, 150), { gain: function (u) { return fb(xs + u * dB); }, color: C.cyan, hot: '#a5f3fc' });
    g.fillStyle = 'rgba(240,171,252,.10)'; g.fillRect(X(xs), b.y + 12, X(dA) - X(xs), b.h - 40);
    [[fa, '#f0abfc', laneA], [fb, '#67e8f9', laneB]].forEach(function (q) {
      g.beginPath();
      for (var i = 0; i <= 200; i++) { var t = xs - len * 0.3 + i / 200 * len * 1.6, yy = q[2].y + q[2].h - q[0](t) * q[2].h; if (i) { g.lineTo(X(t), yy); } else { g.moveTo(X(t), yy); } }
      g.strokeStyle = q[1]; g.lineWidth = 2; g.stroke();
    });
    txt(g, len.toFixed(2) + 's', (X(xs) + X(dA)) / 2, b.y + b.h - 18, 10.5, '#fff', 'center', 700);
    if (ck.playing || ck.t > 0) { playhead(g, X(ck.t), b.y + 16, b.h - 50); }
    playHint(g, ck);
  });

  var pan = fxPlayer('audioPan');
  audioPv('audioPan', pan, function (g, env, ck) {
    var p = env.p, t = ck.playing ? ck.t : env.now, v0 = clamp(num(p.pan, 0) / 100, -1, 1), v;
    if (p.mode === 'auto') { v = clamp(v0 + num(p.depth, 80) / 100 * Math.sin(t * TAU * num(p.rate, 0.5)), -1, 1); }
    else if (p.mode === 'sweep') { var x0 = ck.dur ? (ck.playing || ck.t > 0 ? ck.t / ck.dur : (env.now * 0.25) % 1) : 0, to = clamp(num(p.to, 100) / 100, -1, 1); v = v0 + (to - v0) * x0 * x0 * (3 - 2 * x0); }
    else if (p.mode === 'follow') { v = 0.85 * Math.sin(t * 1.4); }
    else { v = v0; }
    env.backdrop(g, false);
    track(g, TOP);
    var cx = W / 2, cy = TOP.y + TOP.h - 18, R = 120, wd = num(p.width, 100) / 100;
    g.strokeStyle = C.line; g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, cy, R, Math.PI, TAU); g.stroke();
    g.beginPath(); g.arc(cx, cy, R * 0.6, Math.PI, TAU); g.stroke();
    // the listener and the two speakers
    g.fillStyle = C.wave; g.beginPath(); g.arc(cx, cy - 6, 11, 0, TAU); g.fill();
    [[-1, 'L'], [1, 'R']].forEach(function (q) { var sx = cx + q[0] * (R + 24), sy = cy - 10; V.rr(g, sx - 11, sy - 15, 22, 30, 5); g.fillStyle = 'rgba(196,181,253,.25)'; g.fill(); txt(g, q[1], sx, sy, 11, '#fff', 'center', 700); });
    var ang = Math.PI * 1.5 + v * Math.PI / 2 * 0.92, px = cx + Math.cos(ang) * R, py = cy + Math.sin(ang) * R;
    g.save();
    g.strokeStyle = 'rgba(240,171,252,.5)'; g.lineWidth = 12 + 22 * wd; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, R, ang - 0.25 * wd - 0.01, ang + 0.25 * wd + 0.01); g.stroke();
    g.restore();
    g.fillStyle = '#fff'; g.shadowColor = C.hot; g.shadowBlur = 14; g.beginPath(); g.arc(px, py, 9, 0, TAU); g.fill(); g.shadowBlur = 0;
    txt(g, (v < -0.02 ? L2('L ', 'يسار ') : (v > 0.02 ? L2('R ', 'يمين ') : '')) + Math.round(Math.abs(v) * 100), cx, TOP.y + 16, 11, C.faint, 'center', 700);
    var c = colsNow(220);
    lower(g, env, c.cols, ck, c.s && c.s.name);
    playHint(g, ck);
  });
  function speedRate(p, s) { return p.mode === 'length' ? clamp(s.d / Math.max(0.05, num(p.length, 1)), 0.1, 4) : clamp(num(p.speed, 150) / 100, 0.1, 4); }
  var spd = fxPlayer('audioSpeed', { rate: speedRate });
  audioPv('audioSpeed', spd, function (g, env, ck) {
    var p = env.p, c = colsNow(200);
    env.backdrop(g, false);
    var b = { x: 34, y: 34, w: W - 68, h: 280 };
    track(g, b);
    if (!c.cols) { playHint(g, ck); return; }
    var r = speedRate(p, c.s), d0 = c.s.d, d1 = d0 / r, span = Math.max(d0, d1), x = b.x + 16, w = b.w - 32;
    txt(g, L2('Now', 'الآن') + ' · ' + fmtT(d0), x, b.y + 22, 10.5, C.faint);
    wave(g, x, b.y + 34, w * d0 / span, 80, c.cols, { color: 'rgba(196,181,253,.45)' });
    txt(g, L2('After', 'بعد') + ' · ' + fmtT(d1) + ' · ' + Math.round(r * 100) + '%', x, b.y + 146, 10.5, '#fff', 'left', 700);
    var f = ck.dur ? ck.t / ck.dur : 0;
    wave(g, x, b.y + 158, w * d1 / span, 90, c.cols, { played: ck.playing || ck.t > 0 ? f : -1 });
    if (ck.playing || ck.t > 0) { playhead(g, x + w * d1 / span * f, b.y + 158, 90); }
    playHint(g, ck);
  });

  // ---------------------------------------------------------------- reactive
  // these run on the stage's own loop (silent) and follow the sound when it plays: click to hear it
  var react = player('react', function (p) {
    return srcReady().then(function (s) { return { dur: s.d, build: plays(s, s.B, s.a, 1, null, p, s.d) }; });
  });
  function reactive(id, draw) {
    P[id] = {
      dur: function () { var s = srcNow(); return s ? s.d : 4.8; },
      press: function (u, v, p) { if (snd().playing('react')) { snd().stop(); return; } var s = srcNow(); react.begin(p, s ? reactT.last % s.d : 0); },
      hint: ['Click the preview to hear the sound', 'انقر على المعاينة لسماع الصوت'],
      draw: function (g, env) {
        watchSrc(id, env.p);
        var s = srcNow(), tp = snd().pos('react'), t = tp !== null ? tp : env.t;
        reactT.last = t;
        draw(g, env, s, t, tp !== null);
      }
    };
  }
  var reactT = { last: 0 };
  function levelAt(s, t, n) {
    if (!s) { return 0; }
    var cols = seg(s.key, s.B, s.a, s.d, n || 300), i = clamp(Math.floor(t / s.d * cols.length), 0, cols.length - 1);
    return Math.max(-cols[i][0], cols[i][1]) / cols.mx;
  }
  function card(g, cx, cy, sc, rot, a, dx, dy) {
    g.save();
    g.globalAlpha = clamp(a, 0, 1);
    g.translate(cx + (dx || 0), cy + (dy || 0)); g.rotate(rot || 0); g.scale(sc, sc);
    V.card(g, -78, -52, 156, 104, { kind: 'kpi', px: 2 });
    g.restore();
  }
  function driveCard(g, drive, k, amt, t) {
    var cx = W / 2, cy = 112;
    if (drive === 'opacity') { card(g, cx, cy, 1, 0, 1 - Math.min(1, amt) + Math.min(k, Math.min(1, amt))); }
    else if (drive === 'bounce') { card(g, cx, cy, 1, 0, 1, 0, -k * 60); }
    else if (drive === 'rotate') { card(g, cx, cy, 1, k * 45 * Math.PI / 180, 1); }
    else if (drive === 'shake') { card(g, cx, cy, 1, 0, 1, V.noise(t * 9, 1.3) * 120 * k * 0.4, V.noise(t * 9, 7.1) * 120 * k * 0.4); }
    else { card(g, cx, cy, 1 + k, 0, 1); }
  }
  reactive('audioReact', function (g, env, s, t, live) {
    var p = env.p, sm = Math.round(num(p.smooth, 2)), th = num(p.threshold, 10) / 100, amt = num(p.amount, 40) / 100, fps = 30, lv = 0;
    for (var i = 0; i <= sm; i++) { lv += levelAt(s, Math.max(0, t - i / fps)); }
    lv /= sm + 1;
    var k = Math.max(0, lv - th) / Math.max(0.05, 1 - th) * amt;
    env.backdrop(g, false);
    driveCard(g, p.drive, k, amt, t);
    var c = s ? seg(s.key, s.B, s.a, s.d, 220) : null;
    lower(g, env, c, { t: t, dur: s ? s.d : 1, playing: true }, s && s.name, {
      over: function (x, y, w, h) {
        var ty = y + h / 2 - th * h * 0.46;
        g.setLineDash([5, 4]); g.strokeStyle = '#fde68a'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x, ty); g.lineTo(x + w, ty); g.moveTo(x, y + h - (ty - y)); g.lineTo(x + w, y + h - (ty - y)); g.stroke(); g.setLineDash([]);
        txt(g, L2('threshold', 'العتبة'), x + w - 4, ty - 8, 9, '#fde68a', 'right', 700);
      }
    });
    if (!live) { pill(g, '♪  ' + L2('Click to hear it', 'انقر لسماع الصوت'), W / 2, 186, false); }
  });
  // the beats of the sound: like Beat Markers' Listen (local peaks that rise enough, a minimum gap), or a tempo grid
  function beatsOf(s, p, fps) {
    if (!s) { return []; }
    fps = fps || 30;
    var out = [], every = Math.max(1, Math.round(num(p.every, 1)));
    if (p.mode === 'bpm') {
      var step = 60 / clamp(num(p.bpm, 120), 20, 400);
      for (var t = num(p.offset, 0); t < s.d; t += step) { out.push(t); }
    } else {
      var n = Math.max(8, Math.round(s.d * fps)), cols = seg(s.key, s.B, s.a, s.d, n), e = envOf(cols), mx = 0, last = -9, sens = num(p.sens, 60) / 100, gap = num(p.gap, 0.2);
      e.forEach(function (v) { mx = Math.max(mx, v); });
      for (var i = 1; i < n - 1; i++) {
        if (e[i] < e[i - 1] || e[i] < e[i + 1] || e[i] < mx * 0.15) { continue; }
        var lo = e[i]; for (var j = Math.max(0, i - 8); j < i; j++) { lo = Math.min(lo, e[j]); }
        if (e[i] - lo < mx * (0.6 - 0.5 * sens)) { continue; }
        var tt = i / fps;
        if (tt - last < gap) { continue; }
        out.push(tt); last = tt;
      }
    }
    return out.filter(function (x, k) { return k % every === 0; });
  }
  function shapeAt(sh, u) {
    if (u < 0 || u > 1) { return 0; }
    if (sh === 'bounce') { return Math.abs(Math.cos(u * Math.PI * 2.5)) * (1 - u) * (1 - u); }
    if (sh === 'elastic') { return Math.cos(u * Math.PI * 4) * Math.exp(-u * 4); }
    if (sh === 'swell') { return Math.sin(u * Math.PI); }
    return Math.exp(-u * 5);
  }
  reactive('beatPulse', function (g, env, s, t, live) {
    var p = env.p, beats = beatsOf(s, { mode: 'detect', sens: 0.6 * 100, gap: 0.2, every: num(p.every, 1) }), dec = Math.max(0.05, num(p.decay, 0.35)), off = num(p.offset, 0), amt = num(p.amount, 25) / 100;
    if (s && s.beat) { beats = []; for (var b = 0; b < s.d; b += s.beat) { beats.push(b); } beats = beats.filter(function (x, k) { return k % Math.max(1, Math.round(num(p.every, 1))) === 0; }); }
    var k = 0, near = null;
    beats.forEach(function (bt) { if (bt + off <= t && (near === null || bt > near)) { near = bt; } });
    if (near !== null) { k = shapeAt(p.shape, (t - near - off) / dec) * amt; }
    env.backdrop(g, false);
    driveCard(g, p.drive, k, amt, t);
    var c = s ? seg(s.key, s.B, s.a, s.d, 220) : null;
    lower(g, env, c, { t: t, dur: s ? s.d : 1, playing: true }, s && s.name, {
      over: function (x, y, w, h) {
        beats.forEach(function (bt) {
          var xx = x + bt / s.d * w, hit = near === bt && t - bt - off < dec;
          g.fillStyle = hit ? '#fde68a' : 'rgba(253,230,138,.6)';
          g.beginPath(); g.moveTo(xx - 5, y - 12); g.lineTo(xx + 5, y - 12); g.lineTo(xx + 5, y - 6); g.lineTo(xx, y - 2); g.lineTo(xx - 5, y - 6); g.closePath(); g.fill();
        });
      }
    });
    if (!live) { pill(g, '♪  ' + L2('Click to hear it', 'انقر لسماع الصوت'), W / 2, 186, false); }
  });
  reactive('beatMarkers', function (g, env, s, t, live) {
    var p = env.p, beats = beatsOf(s, p);
    env.backdrop(g, false);
    var b = { x: 34, y: 40, w: W - 68, h: 270 };
    var c = s ? seg(s.key, s.B, s.a, s.d, 260) : null;
    var r = lower(g, env, c, { t: t, dur: s ? s.d : 1, playing: true }, s && s.name, { box: b });
    if (!c) { return; }
    beats.forEach(function (bt, i) {
      var xx = r.x + bt / s.d * r.w, past = bt <= t;
      g.strokeStyle = past ? 'rgba(253,230,138,.9)' : 'rgba(253,230,138,.4)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(xx, r.y); g.lineTo(xx, r.y + r.h); g.stroke();
      g.fillStyle = past ? '#fde68a' : 'rgba(253,230,138,.55)';
      g.beginPath(); g.moveTo(xx - 5, r.y - 12); g.lineTo(xx + 5, r.y - 12); g.lineTo(xx + 5, r.y - 6); g.lineTo(xx, r.y - 1); g.lineTo(xx - 5, r.y - 6); g.closePath(); g.fill();
    });
    txt(g, beats.length + ' ' + L2('beats', 'علامة'), b.x + b.w - 14, b.y + 14, 11, '#fde68a', 'right', 700);
    if (!live) { pill(g, '♪  ' + L2('Click to hear it', 'انقر لسماع الصوت'), W / 2, H - 18, false); }
  });
  var fft = null;
  reactive('audioVisualizer', function (g, env, s, t, live) {
    var p = env.p, n = p.style === 'wave' ? 96 : clamp(Math.round(num(p.bands, 64)), 4, 160), vals = [], i, A = live ? snd().analyser() : null;
    if (A) {
      if (!fft || fft.length !== A.frequencyBinCount) { fft = new Uint8Array(A.frequencyBinCount); }
      if (p.style === 'wave') { A.getByteTimeDomainData(fft); for (i = 0; i < n; i++) { vals.push((fft[Math.floor(i / n * fft.length)] - 128) / 128 * 2.2); } }
      else {
        A.getByteFrequencyData(fft);
        var sr = snd().ac().sampleRate, f0 = Math.max(10, num(p.fmin, 40)), f1 = Math.max(f0 * 1.5, num(p.fmax, 2000));
        for (i = 0; i < n; i++) { var f = f0 * Math.pow(f1 / f0, i / Math.max(1, n - 1)), bin = clamp(Math.round(f / (sr / 2) * fft.length), 0, fft.length - 1); vals.push(fft[bin] / 255); }
      }
    } else {
      var lv = levelAt(s, t);
      for (i = 0; i < n; i++) { var u = i / n; vals.push(p.style === 'wave' ? Math.sin(u * 22 + t * 9) * lv * Math.sin(u * Math.PI) * 1.4 : clamp(lv * (1.1 - u * 0.7) * (0.55 + 0.45 * V.noise(i * 0.7, t * 3)), 0, 1)); }
    }
    env.backdrop(g, false);
    g.fillStyle = 'rgba(8,4,20,.35)'; g.fillRect(0, 0, W, H);
    var size = num(p.size, 70) / 100, cy = H * num(p.y, 50) / 100, wdt = W * size, x0 = (W - wdt) / 2, hh = clamp(num(p.height, 2500) / 2500, 0.1, 4) * 70, th = num(p.thick, 8) * 0.5;
    var gr = g.createLinearGradient(0, cy - hh, 0, cy + hh); gr.addColorStop(0, p.colorB || '#8b5cf6'); gr.addColorStop(0.5, p.colorA || '#fff'); gr.addColorStop(1, p.colorB || '#8b5cf6');
    g.save();
    g.shadowColor = p.colorB || '#8b5cf6'; g.shadowBlur = num(p.soft, 10) * 0.6;
    g.fillStyle = gr; g.strokeStyle = gr; g.lineCap = 'round';
    var up = p.side !== 'b', dn = p.side !== 'a';
    if (p.style === 'circle') {
      var R = Math.min(W, H) * 0.22 * size / 0.7;
      for (i = 0; i < n; i++) {
        var a = i / n * TAU - Math.PI / 2, v = Math.abs(vals[i]) * hh * 0.8, r0 = R - (dn ? v * 0.4 : 0), r1 = R + (up ? v : 0);
        g.lineWidth = Math.max(1, th); g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      }
    } else if (p.style === 'wave') {
      g.lineWidth = Math.max(1, th); g.beginPath();
      for (i = 0; i < n; i++) { var xx = x0 + i / (n - 1) * wdt, yy = cy - vals[i] * hh; if (i) { g.lineTo(xx, yy); } else { g.moveTo(xx, yy); } }
      g.stroke();
    } else {
      var bw = wdt / n;
      for (i = 0; i < n; i++) {
        var v2 = Math.abs(vals[i]) * hh, xx2 = x0 + i * bw + bw / 2, top = cy - (up ? v2 : 0), bot = cy + (dn ? v2 : 0);
        if (p.style === 'dots') { var dd = Math.max(2, Math.min(bw * 0.8, th * 1.4)); for (var yy2 = cy - (up ? v2 : 0); yy2 <= cy + (dn ? v2 : 0) + 0.1; yy2 += dd * 1.3) { g.beginPath(); g.arc(xx2, yy2, dd / 2, 0, TAU); g.fill(); } }
        else { var lw = p.style === 'lines' ? Math.max(1, th * 0.5) : Math.max(1, Math.min(bw * 0.9, th)); V.rr(g, xx2 - lw / 2, top - 1, lw, Math.max(2, bot - top + 2), Math.min(lw / 2, 4)); g.fill(); }
      }
    }
    g.restore();
    if (!live) { pill(g, '♪  ' + L2('Click to hear it with the real spectrum', 'انقر لسماعه مع الطيف الحقيقي'), W / 2, H - 18, false); }
  });

  // auto duck: the music dips under a voice (a made-up voice, two phrases)
  function duckGain(p, t, d) {
    var segs = [[0.12 * d, 0.42 * d], [0.55 * d, 0.84 * d]], at = Math.max(0.001, num(p.attack, 0.25)), rl = Math.max(0.001, num(p.release, 0.6)), lo = Math.pow(10, -num(p.amount, 12) / 20), k = 0;
    segs.forEach(function (sg) {
      var v = t < sg[0] - at ? 0 : (t < sg[0] ? (t - (sg[0] - at)) / at : (t <= sg[1] ? 1 : (t < sg[1] + rl ? 1 - (t - sg[1]) / rl : 0)));
      k = Math.max(k, v);
    });
    return { g: 1 - k * (1 - lo), segs: segs };
  }
  var duck = player('autoDuck', function (p) {
    return srcReady().then(function (s) {
      var d = Math.min(s.d, 8);
      return {
        dur: d,
        build: function (c, out, when, off) {
          var m = c.createBufferSource(), mg = c.createGain(), rest = d - off;
          m.buffer = s.B; m.connect(mg); mg.connect(out);
          snd().curveAt(mg.gain, function (u) { return duckGain(p, off + u * rest, d).g; }, when, rest, 512);
          m.start(when, s.a + off, rest);
          // the voice: a buzzing tone through two vowel filters, in syllables
          var o = c.createOscillator(), f1 = snd().biq(c, 'bandpass', 700, 6), f2 = snd().biq(c, 'bandpass', 1200, 8), vg = c.createGain();
          o.type = 'sawtooth'; o.frequency.value = 135;
          var vib = snd().lfo(c, 'sine', 5, 6, when); vib.out.connect(o.frequency);
          o.connect(f1); o.connect(f2); f1.connect(vg); f2.connect(vg); vg.connect(out);
          var segs = duckGain(p, 0, d).segs;
          snd().curveAt(vg.gain, function (u) {
            var t = off + u * rest, on = segs.some(function (sg) { return t >= sg[0] && t <= sg[1]; });
            return on ? 0.9 * (0.35 + 0.65 * Math.abs(Math.sin(t * 5.2 * Math.PI))) : 0;
          }, when, rest, 1024);
          o.start(when);
          return { stop: function () { [m, o, vib.osc].forEach(function (x) { try { x.stop(); } catch (e) {} }); } };
        }
      };
    });
  }, function (p) { return [p.amount, p.attack, p.release].join('|'); });
  audioPv('autoDuck', duck, function (g, env, ck) {
    var p = env.p, s = srcNow();
    env.backdrop(g, false);
    var b = { x: 34, y: 34, w: W - 68, h: 280 };
    track(g, b);
    if (!s) { playHint(g, ck); return; }
    var d = Math.min(s.d, 8), x = b.x + 16, w = b.w - 32, dg = duckGain(p, 0, d);
    txt(g, '♪ ' + s.name, x, b.y + 20, 10.5, C.faint);
    wave(g, x, b.y + 30, w, 110, seg(s.key, s.B, s.a, d, 200), { gain: function (u) { return duckGain(p, u * d, d).g; }, played: ck.playing || ck.t > 0 ? ck.t / d : -1 });
    g.beginPath();
    for (var i = 0; i <= 300; i++) { var u = i / 300, yy = b.y + 30 + 55 - duckGain(p, u * d, d).g * 52; if (i) { g.lineTo(x + u * w, yy); } else { g.moveTo(x + u * w, yy); } }
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    txt(g, '-' + num(p.amount, 12).toFixed(1) + ' dB', x + w * (dg.segs[0][0] + dg.segs[0][1]) / 2 / d, b.y + 152, 10.5, '#fff', 'center', 700);
    txt(g, L2('Voice', 'صوت التعليق'), x, b.y + 182, 10.5, C.faint);
    dg.segs.forEach(function (sg) {
      var x0 = x + sg[0] / d * w, x1 = x + sg[1] / d * w;
      V.rr(g, x0, b.y + 196, x1 - x0, 50, 9); g.fillStyle = 'rgba(103,232,249,.22)'; g.fill();
      g.strokeStyle = 'rgba(103,232,249,.7)'; g.lineWidth = 1.2; g.stroke();
      g.beginPath();
      for (var k = 0; k <= 80; k++) { var uu = k / 80, vv = Math.abs(Math.sin(uu * (x1 - x0) / 9)) * Math.sin(uu * Math.PI); g.moveTo(x0 + uu * (x1 - x0), b.y + 221 - vv * 18); g.lineTo(x0 + uu * (x1 - x0), b.y + 221 + vv * 18); }
      g.strokeStyle = C.cyan; g.lineWidth = 1; g.stroke();
    });
    if (ck.playing || ck.t > 0) { playhead(g, x + w * ck.t / d, b.y + 30, 216); }
    playHint(g, ck);
  });
})();
