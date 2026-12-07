/* SaaSFlow previews - UI controls (Toggle, Progress, Slider), feedback (Toast, Loader, Status Icon) and bursts
 * (Line Burst, Confetti, Sparkles). The host rigs' math in comp pixels, drawn round the stage centre at the
 * comp's scale (env.k). */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, E = V.E, TAU = Math.PI * 2, D2R = Math.PI / 180;
  var HINT = ['Made on the selected layer, or in the middle of the comp.', 'تُصنع فوق الطبقة المحددة أو في منتصف الكومب.'];

  function mixHex(a, b, k) { return V.css(V.mixRGB(V.hex2rgb(a), V.hex2rgb(b), clamp(k, 0, 1))); }
  function hash(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function E3(x) { return 1 - Math.pow(1 - clamp(x, 0, 1), 3); }
  // draw fn in comp px round the stage centre. size [w, h] (comp px): small pieces are shown magnified (up to
  // 3x) with a tag saying so, so a 96 px loader is not a dot on the stage
  function at(g, env, fn, size) {
    var z = 1;
    if (size) { z = clamp(Math.min(W * 0.62 / Math.max(size[0] * env.k, 1), H * 0.5 / Math.max(size[1] * env.k, 1)), 1, 3); z = z < 1.15 ? 1 : Math.round(z * 4) / 4; }
    g.save(); g.translate(W / 2, H / 2); g.scale(env.k * z, env.k * z); fn(g); g.restore();
    if (z > 1) { X.tag(g, '\u00d7' + z, W - 52, 12); }
  }
  function box(g, cx, cy, w, h, r) { V.rr(g, cx - w / 2, cy - h / 2, Math.max(w, 0), Math.max(h, 0), r); }
  // the first f (0..1) of a polyline's length
  function partLine(g, pts, f) {
    var len = 0, i, seg = [];
    for (i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
    var left = len * clamp(f, 0, 1);
    if (left <= 0.001) { return; }
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length && left > 0; i++) {
      var k = Math.min(1, left / Math.max(seg[i - 1], 0.0001));
      g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
      left -= seg[i - 1];
    }
    g.stroke();
  }
  function label(g, txt, x, y, size, color, align) {
    g.save(); g.font = V.font(size, 700, txt); g.fillStyle = color || '#fff'; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    g.fillText(txt, x, y); g.restore();
  }

  // ================================================================ UI controls
  P.uiToggle = {
    hint: HINT,
    dur: function (p) {
      var d = Math.max(num(p.duration, 0.35), 0.01), n = Math.max(Math.round(num(p.toggles, 1)), 1);
      return clamp(num(p.start, 0.3) + (n - 1) * Math.max(num(p.every, 1.2), d) + d + 1.2, 1.5, 14);
    },
    draw: function (g, env) {
      var p = env.p, w = Math.max(num(p.width, 160), 1), h = w * 0.56, pd = h * 0.1, kd = h - 2 * pd;
      var d = Math.max(num(p.duration, 0.35), 0.01), n = Math.max(Math.round(num(p.toggles, 1)), 1), gp = Math.max(num(p.every, 1.2), d);
      var z = p.easing || 'back', t = env.t - num(p.start, 0.3), s0 = p.state === 'off' ? 1 : 0, sx = s0, mv = 0;
      for (var i = 0; i < n; i++) {
        var u = clamp((t - i * gp) / d, 0, 1);
        if (u <= 0) { break; }
        var fr = (i % 2 === 0) ? s0 : 1 - s0;
        sx = fr + (1 - 2 * fr) * E(u, z);
        mv = u < 1 ? Math.sin(Math.PI * u) : 0;
      }
      var kx = -w / 2 + pd + kd / 2 + (w - 2 * pd - kd) * sx, kw = kd * (1 + clamp(num(p.stretch, 35), 0, 100) / 100 * 0.6 * mv);
      var sc = 1 - clamp(num(p.press, 6), 0, 30) / 100 * mv;
      at(g, env, function (x) {
        x.scale(sc, sc);
        box(x, 0, 0, w, h, h / 2); x.fillStyle = mixHex(p.offColor || '#3b3450', p.onColor || '#7c3aed', clamp(sx, 0, 1)); x.fill();
        box(x, kx, h * 0.05, kw, kd, kd / 2); x.fillStyle = 'rgba(0,0,0,.22)'; x.fill();
        box(x, kx, 0, kw, kd, kd / 2); x.fillStyle = p.knobColor || '#ffffff'; x.fill();
      }, [w, h]);
    }
  };

  function progAt(p, t) {
    var u = clamp((t - num(p.start, 0.3)) / Math.max(num(p.duration, 2), 0.01), 0, 1);
    var a = clamp(num(p.from, 0), 0, 100) / 100, b = clamp(num(p.to, 100), 0, 100) / 100;
    return clamp(a + (b - a) * E(u, p.easing || 'inout'), 0, 1);
  }
  P.uiProgress = {
    hint: HINT,
    dur: function (p) { return clamp(num(p.start, 0.3) + Math.max(num(p.duration, 2), 0.1) + 1.2, 1.5, 14); },
    draw: function (g, env) {
      var p = env.p, st = p.style || 'bar', w = Math.max(num(p.size, 640), 1), th = Math.max(num(p.thickness, 16), 0.5), pr = progAt(p, env.t);
      var c1 = p.color || '#a855f7', c2 = p.endColor || '#f0abfc', fill = mixHex(c1, c2, pr), round = p.round !== false;
      var track = V.rgba(p.trackColor || '#2a2338', clamp(num(p.trackOpacity, 100), 0, 100) / 100);
      at(g, env, function (x) {
        if (st === 'ring') {
          x.lineWidth = th; x.lineCap = round ? 'round' : 'butt';
          x.strokeStyle = track; x.beginPath(); x.arc(0, 0, w / 2, 0, TAU); x.stroke();
          if (pr > 0.0005) { x.strokeStyle = fill; x.beginPath(); x.arc(0, 0, w / 2, -Math.PI / 2, -Math.PI / 2 + TAU * pr); x.stroke(); }
        } else if (st === 'seg') {
          var n = Math.max(Math.round(num(p.segments, 10)), 1), gp = Math.max(num(p.segGap, 8), 0), sl = Math.max((w - gp * (n - 1)) / n, 0.1);
          var q = Math.floor(pr * n + 0.0001);
          for (var i = 0; i < n; i++) {
            x.fillStyle = i < q ? fill : track;
            x.fillRect(-w / 2 + i * (sl + gp), -th / 2, sl, th);
          }
        } else {
          box(x, 0, 0, w, th, round ? th / 2 : 0); x.fillStyle = track; x.fill();
          if (pr > 0.0005) { box(x, -w / 2 + w * pr / 2, 0, w * pr, th, round ? th / 2 : 0); x.fillStyle = fill; x.fill(); }
        }
        if (p.label !== false) {
          var txt = Math.round(pr * 100) + '%', fs = st === 'ring' ? w * 0.22 : Math.max(th * 1.6, 26);
          x.font = V.font(fs, 700, txt);
          var hw = x.measureText(txt).width / 2;
          if (st === 'ring') { label(x, txt, 0, 0, fs); }
          else { label(x, txt, Math.max(Math.min(-w / 2 + w * pr, w / 2 - hw), -w / 2 + hw), -th / 2 - 14 - fs * 0.35, fs); }
        }
      }, st === 'ring' ? [w + th, w + th] : [w, th * 2 + 90]);
    }
  };

  P.uiSlider = {
    hint: HINT,
    dur: function (p) { return clamp(num(p.start, 0.3) + Math.max(num(p.duration, 1.2), 0.05) + 1, 1.5, 14); },
    draw: function (g, env) {
      var p = env.p, w = Math.max(num(p.width, 560), 1), th = Math.max(num(p.thickness, 8), 0.5), kd = Math.max(num(p.knob, 32), 1);
      var u = clamp((env.t - num(p.start, 0.3)) / Math.max(num(p.duration, 1.2), 0.01), 0, 1);
      var a = clamp(num(p.from, 20), 0, 100), b = clamp(num(p.to, 75), 0, 100), v = a + (b - a) * E(u, p.easing || 'inout');
      var mv = (u > 0 && u < 1) ? Math.sin(Math.PI * u) : 0, vc = clamp(v, 0, 100), sx = -w / 2 + w * vc / 100;
      var bw = kd * 2.1, bh = kd * 1.3, by = -kd / 2 - 14 - bh * 0.75, fc = p.color || '#a855f7';
      at(g, env, function (x) {
        var n = Math.round(num(p.ticks, 0));
        if (n > 0) { x.fillStyle = p.trackColor || '#2f2840'; for (var i = 0; i <= n; i++) { x.fillRect(-w / 2 + i * w / n - 1, th * 2.2 - th * 0.8, 2, th * 1.6); } }
        box(x, 0, 0, w, th, th / 2); x.fillStyle = p.trackColor || '#2f2840'; x.fill();
        box(x, -w / 2 + w * vc / 200, 0, w * vc / 100, th, th / 2); x.fillStyle = fc; x.fill();
        if (p.halo !== false && mv > 0) { x.globalAlpha = 0.3 * mv; x.beginPath(); x.arc(sx, 0, kd * (1 + 1.1 * mv) / 2, 0, TAU); x.fillStyle = fc; x.fill(); x.globalAlpha = 1; }
        x.beginPath(); x.arc(sx, 0, kd * (1 + 0.12 * mv) / 2, 0, TAU); x.fillStyle = p.knobColor || '#ffffff'; x.fill();
        if (p.bubble !== false) {
          box(x, sx, by, bw, bh, bh * 0.3); x.fillStyle = fc; x.fill();
          x.beginPath(); x.moveTo(sx - bh * 0.2, by + bh / 2 - 1); x.lineTo(sx + bh * 0.2, by + bh / 2 - 1); x.lineTo(sx, by + bh / 2 + bh * 0.22); x.closePath(); x.fill();
          label(x, v.toFixed(Math.round(clamp(num(p.decimals, 0), 0, 2))), sx, by, kd * 0.6);
        }
      }, [w + kd, kd * 4.5]);
    }
  };

  // ================================================================ feedback
  var TOAST_COL = { success: '#22c55e', info: '#3b82f6', warning: '#f59e0b', error: '#ef4444' };
  var TOAST_GLYPH = {
    success: [[[-9, 0.5], [-3, 7], [9.5, -6.5]]], info: [[[0, -2], [0, 9]], [[0, -9], [0, -8.6]]],
    warning: [[[0, -9], [0, 3]], [[0, 8.6], [0, 9]]], error: [[[-7, -7], [7, 7]], [[7, -7], [-7, 7]]]
  };
  P.uiToast = {
    hint: ['The message is its own text layer: edit it in After Effects and the card grows to fit.', 'الرسالة طبقة نص مستقلة: عدّلها في أفتر إفكتس والبطاقة تتمدد حسبها.'],
    dur: function (p) { var d = Math.max(num(p.duration, 0.5), 0.05); return clamp(num(p.start, 0.3) + 2 * d + Math.max(num(p.hold, 2.5), 0) + 0.7, 1.5, 20); },
    draw: function (g, env) {
      var p = env.p, msg = 'Changes saved', d = Math.max(num(p.duration, 0.5), 0.01), ho = Math.max(num(p.hold, 2.5), 0), z = p.easing || 'back';
      var t = env.t - num(p.start, 0.3), ki = E(clamp(t / d, 0, 1), z), ko = V.Ei(clamp((t - d - ho) / d, 0, 1), 'smooth');
      var off = (1 - ki) + ko, vis = clamp(Math.min(ki, 1), 0, 1) * (1 - ko), ds = num(p.distance, 140), fr = p.from || 'top';
      var ox = fr === 'right' ? ds * off : (fr === 'left' ? -ds * off : 0), oy = fr === 'top' ? -ds * off : (fr === 'bottom' ? ds * off : 0);
      var sc = fr === 'scale' ? 0.6 + 0.4 * (1 - Math.min(off, 1)) : 1, ty = p.type || 'success';
      var ac = p.autoColor === false ? (p.accent || '#a855f7') : TOAST_COL[ty] || TOAST_COL.success;
      var ti = clamp((t - d) / Math.max(ho, 0.01), 0, 1), hh = 88;
      if (vis <= 0.001) { return; }
      at(g, env, function (x) {
        x.font = V.font(30, 700, msg);
        var tw = x.measureText(msg).width, w = Math.max(num(p.minWidth, 480), tw + 112), r = clamp(num(p.roundness, 16), 0, 44);
        x.globalAlpha = vis; x.translate(ox, oy); x.scale(sc, sc);
        x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 36 * env.k * (env.px || 1); x.shadowOffsetY = 12 * env.k * (env.px || 1);
        box(x, 0, 0, w, hh, r); x.fillStyle = V.rgba(p.card || '#1c1628', clamp(num(p.cardOpacity, 96), 0, 100) / 100); x.fill(); x.restore();
        if (num(p.border, 1) > 0) { box(x, 0, 0, w, hh, r); x.lineWidth = num(p.border, 1); x.strokeStyle = 'rgba(255,255,255,.14)'; x.stroke(); }
        x.beginPath(); x.arc(-w / 2 + 44, 0, 22, 0, TAU); x.fillStyle = V.rgba(ac, 0.2); x.fill();
        x.save(); x.translate(-w / 2 + 44, 0); x.strokeStyle = ac; x.lineWidth = 3.5; x.lineCap = 'round'; x.lineJoin = 'round';
        var gf = E3((t - d * 0.6) / 0.35);
        (TOAST_GLYPH[ty] || TOAST_GLYPH.success).forEach(function (pts) { partLine(x, pts, gf); });
        x.restore();
        label(x, msg, -w / 2 + 84, 0, 30, p.textColor || '#ffffff', 'left');
        if (p.timer !== false && ti < 1) { box(x, -w / 2 + 16 + (w - 32) * (1 - ti) / 2, hh / 2 - 7, (w - 32) * (1 - ti), 3, 1.5); x.fillStyle = ac; x.fill(); }
      }, [Math.max(num(p.minWidth, 480), 420) + 2 * Math.abs(ds) * (fr === 'left' || fr === 'right' ? 1 : 0), hh + 2 * Math.abs(ds) * (fr === 'top' || fr === 'bottom' ? 1 : 0)]);
    }
  };

  P.uiLoader = {
    hint: HINT,
    dur: function (p) { return clamp(4 / Math.max(num(p.speed, 1), 0.25), 2, 8); },
    draw: function (g, env) {
      var p = env.p, st = p.style || 'ring', sz = Math.max(num(p.size, 96), 1), th = Math.max(num(p.thickness, 9), 0.5);
      var c = env.t * Math.max(num(p.speed, 1), 0), n = clamp(Math.round(num(p.count, 3)), 2, 8), sp = sz / n;
      var c1 = p.color || '#a855f7', c2 = p.color2 || '#f0abfc', fd = Math.max(num(p.fade, 0.25), 0.001);
      var a = clamp(Math.min(env.t / fd, (env.dur - env.t) / fd), 0, 1), i;
      at(g, env, function (x) {
        x.globalAlpha = a;
        if (st === 'ring') {
          var wv = 0.5 - 0.5 * Math.cos(Math.PI * c), len = (14 + 56 * wv) / 100, o0 = (c * 360 + 90 * Math.sin(Math.PI * c)) * D2R - Math.PI / 2;
          x.lineWidth = th; x.lineCap = 'butt'; x.strokeStyle = V.rgba(c1, clamp(num(p.trackOpacity, 18), 0, 100) / 100 * a);
          x.beginPath(); x.arc(0, 0, sz / 2, 0, TAU); x.stroke();
          x.lineCap = 'round'; x.strokeStyle = mixHex(c1, c2, wv); x.beginPath(); x.arc(0, 0, sz / 2, o0, o0 + TAU * len); x.stroke();
        } else if (st === 'dots') {
          for (i = 0; i < n; i++) {
            var bb = Math.max(0, Math.sin(TAU * (c - i * 0.14))), dd = Math.max(sp * 0.55, 1) * (0.8 + 0.2 * bb);
            x.beginPath(); x.arc((i - (n - 1) / 2) * sp, -bb * sz * 0.22, dd / 2, 0, TAU); x.fillStyle = mixHex(c1, c2, bb); x.fill();
          }
        } else if (st === 'bars') {
          for (i = 0; i < n; i++) {
            var b2 = 0.5 + 0.5 * Math.sin(TAU * (c - i * 0.12)), bw = Math.max(sp * 0.5, 1), bh = sz * (0.3 + 0.7 * b2);
            box(x, (i - (n - 1) / 2) * sp, 0, bw, bh, sp * 0.25); x.fillStyle = mixHex(c1, c2, b2); x.fill();
          }
        } else {
          for (i = 0; i < 2; i++) {
            var ph = c * 0.8 + i * 0.5; ph -= Math.floor(ph);
            x.globalAlpha = a * (1 - ph); x.lineWidth = th * 0.6; x.strokeStyle = c1;
            x.beginPath(); x.arc(0, 0, Math.max(sz * ph / 2, 0.1), 0, TAU); x.stroke();
          }
          x.globalAlpha = a; x.beginPath(); x.arc(0, 0, sz * 0.15 * (1 + 0.12 * Math.sin(TAU * c)), 0, TAU); x.fillStyle = c2; x.fill();
        }
      }, [sz * 1.3, sz * 1.3]);
    }
  };

  var STATUS_COL = ['#22c55e', '#ef4444', '#f59e0b', '#3b82f6'], STATUS_TYPES = ['success', 'error', 'warning', 'info'];
  var STATUS_GLYPH = [
    [[[-42, 2], [-12, 32], [45, -30]]], [[[-32, -32], [32, 32]], [[32, -32], [-32, 32]]],
    [[[0, -44], [0, 14]], [[0, 38], [0, 40]]], [[[0, -40], [0, -38]], [[0, -12], [0, 44]]]
  ];
  P.uiStatus = {
    hint: HINT,
    dur: function (p) { return clamp(num(p.start, 0.3) + Math.max(num(p.duration, 1.1), 0.1) + 1.2, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, ti = Math.max(STATUS_TYPES.indexOf(p.type || 'success'), 0), lk = p.look || 'filled', sz = Math.max(num(p.size, 180), 1), th = Math.max(num(p.thickness, 10), 0.5);
      var u = (env.t - num(p.start, 0.3)) / Math.max(num(p.duration, 1.1), 0.01), cl = p.autoColor === false ? (p.color || '#a855f7') : STATUS_COL[ti];
      if (u <= 0) { return; }
      var sc = (0.5 + 0.5 * E(clamp(u / 0.35, 0, 1), p.easing || 'back')) * (1 + 0.08 * Math.sin(Math.PI * clamp((u - 0.8) / 0.2, 0, 1)));
      var fl = E3((u - 0.35) / 0.25), gs = sz / 200;
      at(g, env, function (x) {
        x.scale(sc, sc); x.lineCap = 'round'; x.lineJoin = 'round';
        if (lk !== 'outline' && fl > 0) { x.globalAlpha = lk === 'soft' ? 0.18 * fl : fl; x.beginPath(); x.arc(0, 0, sz / 2, 0, TAU); x.fillStyle = cl; x.fill(); x.globalAlpha = 1; }
        var rd = E3(u / 0.5);
        if (rd > 0) { x.lineWidth = th; x.strokeStyle = cl; x.beginPath(); x.arc(0, 0, sz / 2, -Math.PI / 2, -Math.PI / 2 + TAU * rd); x.stroke(); }
        x.save(); x.scale(gs, gs); x.lineWidth = th / gs; x.strokeStyle = lk === 'filled' ? '#ffffff' : cl;
        STATUS_GLYPH[ti].forEach(function (pts) { partLine(x, pts, E3((u - 0.45) / 0.35)); });
        x.restore();
        if (p.burst !== false && u > 0.62 && u < 1) {
          var v = clamp((u - 0.62) / 0.38, 0, 1), e0 = E3((v - 0.3) / 0.7), e1 = 1 - Math.pow(2, -10 * clamp(v / 0.5, 0, 1));
          x.lineWidth = th * 0.6; x.strokeStyle = cl;
          for (var k = 0; k < 8; k++) {
            var ang = k * 45 * D2R - Math.PI / 2, r0 = sz * 0.64, r1 = sz * 0.84, ra = r0 + (r1 - r0) * e0, rb = r0 + (r1 - r0) * e1;
            if (rb - ra > 0.1) { x.beginPath(); x.moveTo(Math.cos(ang) * ra, Math.sin(ang) * ra); x.lineTo(Math.cos(ang) * rb, Math.sin(ang) * rb); x.stroke(); }
          }
        }
      }, [sz * 1.8, sz * 1.8]);
    }
  };

  // ================================================================ bursts
  var LEAD = 0.35;
  P.lineBurst = {
    hint: HINT,
    dur: function (p) { return LEAD + Math.max(num(p.duration, 0.6), 0.1) + 0.9; },
    draw: function (g, env) {
      var p = env.p, d = Math.max(num(p.duration, 0.6), 0.1), n = Math.max(Math.round(num(p.lines, 12)), 1);
      var r0 = Math.max(num(p.radius, 60), 0), ln = Math.max(num(p.length, 110), 0.1), tv = num(p.travel, 70);
      K.layerBar(g, env, LEAD, LEAD + d);
      var parts = [[0, 1, p.color || '#f0abfc', 1, 0]];
      if (p.alternate !== false) { parts.push([0.08, 0.55, p.color2 || '#a855f7', 0.8, 180 / n]); }
      at(g, env, function (x) {
        x.rotate(num(p.rotation, 0) * D2R); x.lineCap = p.round === false ? 'butt' : 'round';
        parts.forEach(function (pt) {
          var u = clamp((env.t - LEAD) / d - pt[0], 0, 1);
          if (env.t < LEAD) { return; }
          var a0 = E3((u - 0.3) / 0.7), a1 = E3(u / 0.55), off = tv * E3(u), L = ln * pt[1];
          if (a1 - a0 < 0.001) { return; }
          x.strokeStyle = pt[2]; x.lineWidth = Math.max(num(p.thickness, 6), 0.1) * pt[3];
          for (var i = 0; i < n; i++) {
            var ang = (i * 360 / n + pt[4]) * D2R - Math.PI / 2, ra = r0 + off + L * a0, rb = r0 + off + L * a1;
            x.beginPath(); x.moveTo(Math.cos(ang) * ra, Math.sin(ang) * ra); x.lineTo(Math.cos(ang) * rb, Math.sin(ang) * rb); x.stroke();
          }
        });
      }, [2 * (r0 + Math.abs(tv) + ln), 2 * (r0 + Math.abs(tv) + ln)]);
    }
  };

  // the host's confetti physics for piece i (y down, comp px from the layer's [0, 0])
  function confettiPiece(p, i, t, env) {
    var sd = num(p.seed, 1) * 17.13 + i * 3.71, h = function (k) { return hash(sd + k * 1.913); };
    var st = p.style || 'up', pw = Math.max(num(p.power, 2200), 0), sp = clamp(num(p.spread, 70), 0, 360) * D2R;
    var gr = Math.max(num(p.gravity, 1800), 0), kk = Math.max(num(p.drag, 2), 0);
    var tt = t - h(4) * 0.08, x0 = 0, y0 = 0, a = -Math.PI / 2 + (h(1) - 0.5) * sp, v = pw * (0.55 + 0.45 * h(2));
    if (st === 'explode') { a = h(1) * TAU; v = pw * (0.3 + 0.7 * h(2)); }
    if (st === 'rain') { x0 = (h(1) - 0.5) * env.compW * 1.1; y0 = -env.compH * (0.55 + 0.5 * h(2)); a = Math.PI / 2; v = 60 * h(3); gr *= 0.12; tt += h(5) * 0.6; }
    if (st === 'cannons') { var s = (i % 2 === 0) ? -1 : 1; x0 = s * env.compW * 0.48; y0 = env.compH * 0.48; a = -Math.PI / 2 - s * (0.55 + (h(1) - 0.5) * sp * 0.5); }
    var vx = Math.cos(a) * v, vy = Math.sin(a) * v, t2 = Math.max(tt, 0), px, py;
    if (kk < 0.01) { px = vx * t2; py = vy * t2 + 0.5 * gr * t2 * t2; }
    else { var f = (1 - Math.exp(-kk * t2)) / kk; px = vx * f; py = (vy - gr / kk) * f + gr * t2 / kk; }
    if (st === 'rain') { px += 24 * Math.sin(t2 * 3 + h(6) * 6.283); }
    return { x: x0 + px, y: y0 + py, live: tt >= 0, rot: h(7) * 360 + num(p.spin, 1.5) * 360 * t2 * (h(8) > 0.5 ? 1 : -1),
      fl: p.flutter === false ? 1 : Math.cos(TAU * (t2 * (1.2 + 1.8 * h(10)) + h(11))), c: Math.floor(h(9) * 4) };
  }
  P.confetti = {
    hint: HINT,
    dur: function (p) { return 0.3 + Math.max(num(p.duration, 2.5), 0.2) + 0.5; },
    draw: function (g, env) {
      var p = env.p, d = Math.max(num(p.duration, 2.5), 0.2), t = env.t - 0.3, u = t / d, sz = Math.max(num(p.size, 16), 1);
      var n = clamp(Math.round(num(p.pieces, 40)), 0, 50), cols = [p.color1 || '#a855f7', p.color2 || '#f0abfc', p.color3 || '#22d3ee', p.color4 || '#fde047'];
      K.layerBar(g, env, 0.3, 0.3 + d);
      if (t < 0 || u > 1) { return; }
      var fade = p.fade === false ? 1 : clamp((1 - u) / 0.25, 0, 1), shp = p.shapes || 'mixed';
      at(g, env, function (x) {
        for (var i = 0; i < n; i++) {
          var q = confettiPiece(p, i, t, env);
          if (!q.live) { continue; }
          var kd = shp === 'mixed' ? (i % 3 === 0 ? 'circle' : (i % 5 === 1 ? 'ribbon' : 'rect')) : shp;
          x.save(); x.globalAlpha = fade; x.translate(q.x, q.y); x.rotate(q.rot * D2R); x.scale(q.fl, 1); x.fillStyle = cols[q.c];
          if (kd === 'circle') { x.beginPath(); x.arc(0, 0, sz * 0.35, 0, TAU); x.fill(); }
          else if (kd === 'ribbon') { x.fillRect(-sz * 0.16, -sz * 0.85, sz * 0.32, sz * 1.7); }
          else { x.fillRect(-sz / 2, -sz * 0.31, sz, sz * 0.62); }
          x.restore();
        }
      });
    }
  };

  function starPath(x, n, ro, ri) {
    x.beginPath();
    for (var k = 0; k < n * 2; k++) {
      var r = k % 2 ? ri : ro, a = k * Math.PI / n - Math.PI / 2;
      if (k) { x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } else { x.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    }
    x.closePath();
  }
  P.sparkles = {
    hint: HINT,
    dur: function (p) { return p.mode === 'burst' ? 2.4 : 5; },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.count, 14)), 0, 30), aw = num(p.areaW, 640), ah = num(p.areaH, 320), spd = Math.max(num(p.speed, 1), 0.01);
      var pts = clamp(Math.round(num(p.points, 4)), 3, 8), sharp = clamp(num(p.sharp, 80), 0, 100) / 100, t = env.t, glow = clamp(num(p.glow, 45), 0, 100) / 100;
      at(g, env, function (x) {
        x.globalCompositeOperation = 'lighter';
        for (var i = 0; i < n; i++) {
          var sd = num(p.seed, 1) * 11.7 + i * 5.31, h = function (k) { return hash(sd + k * 2.137); };
          var sz = Math.max(num(p.size, 26), 0.5) * (0.5 + 0.5 * h(5)), v;
          if (p.mode === 'burst') { v = Math.sin(Math.PI * clamp((t - h(3) * 0.7) / (0.5 / spd), 0, 1)); }
          else { var pr = (0.7 + 0.6 * h(4)) / spd; v = Math.pow(Math.max(0, Math.sin(TAU * (t / pr + h(3)))), 3); }
          if (v < 0.01) { continue; }
          var y = (h(2) - 0.5) * ah - t * num(p.drift, 0);
          if (ah > 1) { y += ah / 2; y = y - Math.floor(y / ah) * ah - ah / 2; }
          var cl = i % 3 === 0 ? (p.accent || '#f0abfc') : (p.color || '#ffffff');
          x.save(); x.translate((h(1) - 0.5) * aw, y); x.rotate(((h(6) - 0.5) * 30 + t * 20 * (h(7) > 0.5 ? 1 : -1)) * D2R); x.scale(v, v);
          if (glow > 0) { var gg = x.createRadialGradient(0, 0, 0, 0, 0, sz * 1.3); gg.addColorStop(0, V.rgba(cl, 0.55 * glow)); gg.addColorStop(1, V.rgba(cl, 0)); x.fillStyle = gg; x.fillRect(-sz * 1.3, -sz * 1.3, sz * 2.6, sz * 2.6); }
          starPath(x, pts, sz / 2, sz / 2 * (1 - 0.88 * sharp)); x.fillStyle = cl; x.fill();
          x.restore();
        }
      }, [aw + num(p.size, 26), ah + num(p.size, 26)]);
    }
  };
})();
