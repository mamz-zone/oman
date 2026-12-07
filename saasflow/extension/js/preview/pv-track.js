/* SaaSFlow previews - Tracking: a handheld night shot (drifting camera) and what each tracking tool does to it:
 * trackers on its features, a stabilized split view, attached layers, a pinned screen, lock-on and tracked blur. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, TAU = Math.PI * 2, fn = X.fnoise;
  var DUR = 4.8;

  // ---------------------------------------------------------------- the shot
  // features in shot coordinates (the shot is drawn around the stage, the camera moves it)
  var BILL = [[372, 92], [492, 102], [370, 178], [490, 172]];
  var FACE = [182, 214];
  var LAMPS = [[262, 150], [566, 136]];
  var WIN = (function () {
    var a = [], s = 7;
    for (var i = 0; i < 160; i++) { s = (s * 9301 + 49297) % 233280; a.push(s / 233280); }
    return a;
  })();
  function shotDraw(x) {
    var g = x.createLinearGradient(0, -60, 0, H + 60);
    g.addColorStop(0, '#120a2e'); g.addColorStop(0.55, '#2a1858'); g.addColorStop(1, '#3b1f6e');
    x.fillStyle = g; x.fillRect(-120, -90, W + 240, H + 180);
    // moon and haze
    x.fillStyle = 'rgba(253,230,255,.85)'; x.beginPath(); x.arc(86, 54, 14, 0, TAU); x.fill();
    // skyline with lit windows
    var b = [[-110, 120, 90], [-10, 70, 70], [70, 130, 64], [150, 96, 58], [222, 60, 52], [300, 84, 210], [520, 52, 66], [596, 110, 84], [690, 76, 120]];
    b.forEach(function (bd, i) {
      x.fillStyle = i % 2 ? '#1a1036' : '#150c2c';
      x.fillRect(bd[0], bd[1], bd[2], H + 60 - bd[1]);
      for (var yy = bd[1] + 10, k = 0; yy < H * 0.78; yy += 14) {
        for (var xx = bd[0] + 8; xx < bd[0] + bd[2] - 8; xx += 12, k++) {
          if (WIN[(i * 31 + k) % WIN.length] > 0.62) { x.fillStyle = WIN[(i * 17 + k) % WIN.length] > 0.5 ? 'rgba(253,224,171,.75)' : 'rgba(196,181,253,.55)'; x.fillRect(xx, yy, 5, 7); }
        }
      }
    });
    // the billboard (a screen in the shot)
    x.save();
    x.beginPath(); x.moveTo(BILL[0][0], BILL[0][1]); x.lineTo(BILL[1][0], BILL[1][1]); x.lineTo(BILL[3][0], BILL[3][1]); x.lineTo(BILL[2][0], BILL[2][1]); x.closePath();
    x.fillStyle = '#0b0620'; x.fill();
    x.lineWidth = 3; x.strokeStyle = '#f0abfc'; x.shadowColor = '#f0abfc'; x.shadowBlur = 10; x.stroke();
    x.restore();
    // street
    x.fillStyle = '#0d0820'; x.fillRect(-120, H * 0.72, W + 240, H);
    x.strokeStyle = 'rgba(196,181,253,.25)'; x.lineWidth = 2;
    for (var k = -6; k <= 6; k++) { x.beginPath(); x.moveTo(W / 2 + k * 30, H * 0.72); x.lineTo(W / 2 + k * 150, H + 80); x.stroke(); }
    // street lamps
    LAMPS.forEach(function (l) {
      x.strokeStyle = '#2b1f4a'; x.lineWidth = 4; x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[0], H * 0.8); x.stroke();
      var r = x.createRadialGradient(l[0], l[1], 1, l[0], l[1], 26);
      r.addColorStop(0, 'rgba(254,240,200,1)'); r.addColorStop(0.25, 'rgba(253,224,171,.6)'); r.addColorStop(1, 'rgba(253,224,171,0)');
      x.fillStyle = r; x.beginPath(); x.arc(l[0], l[1], 26, 0, TAU); x.fill();
    });
    // a person in the street
    x.fillStyle = '#c4b5fd'; x.beginPath(); x.arc(FACE[0], FACE[1], 19, 0, TAU); x.fill();
    x.fillStyle = '#7c3aed'; x.beginPath(); x.moveTo(FACE[0] - 36, H * 0.9); x.quadraticCurveTo(FACE[0], FACE[1] + 8, FACE[0] + 36, H * 0.9); x.fill();
    x.fillStyle = '#1e1040'; x.fillRect(FACE[0] - 10, FACE[1] - 4, 7, 4); x.fillRect(FACE[0] + 3, FACE[1] - 4, 7, 4);
  }
  // the handheld camera: a slow pan with hand shake; amt scales the shake
  function camAt(t, amt) {
    amt = amt === undefined ? 1 : amt;
    return { dx: Math.sin(t * 0.9) * 42 + fn(t * 1.1, 1, 0.6) * 15 * amt, dy: Math.sin(t * 0.6 + 1) * 12 + fn(t * 1.3, 2, 0.6) * 9 * amt,
      r: Math.sin(t * 0.55) * 2.4 + fn(t * 0.9, 3, 0.4) * 1.3 * amt, s: 1.07 + 0.05 * Math.sin(t * 0.45) };
  }
  function camXf(x, c) { x.translate(W / 2 + c.dx, H / 2 + c.dy); x.rotate(c.r * Math.PI / 180); x.scale(c.s, c.s); x.translate(-W / 2, -H / 2); }
  function toSt(p, c) {
    var x = (p[0] - W / 2) * c.s, y = (p[1] - H / 2) * c.s, a = c.r * Math.PI / 180;
    return [W / 2 + c.dx + x * Math.cos(a) - y * Math.sin(a), H / 2 + c.dy + x * Math.sin(a) + y * Math.cos(a)];
  }
  function shotLayer(env, c) { var L = env.layer(); L.save(); camXf(L, c); shotDraw(L); L.restore(); return L; }
  function caption(g, txt, x, y) { X.tag(g, txt, x, y); }
  function cross(g, p, s, col) {
    g.save(); g.strokeStyle = col || '#fde68a'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(p[0] - s, p[1]); g.lineTo(p[0] + s, p[1]); g.moveTo(p[0], p[1] - s); g.lineTo(p[0], p[1] + s); g.stroke();
    g.restore();
  }
  function trackBox(g, p, f, s, col) {
    g.save(); g.strokeStyle = col; g.lineWidth = 1.4;
    g.strokeRect(p[0] - f / 2, p[1] - f / 2, f, f);
    g.setLineDash([4, 3]); g.globalAlpha = 0.7; g.strokeRect(p[0] - s / 2, p[1] - s / 2, s, s);
    g.restore();
    cross(g, p, 4, col);
  }
  function lerp2(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
  function billCenter() { return [(BILL[0][0] + BILL[1][0] + BILL[2][0] + BILL[3][0]) / 4, (BILL[0][1] + BILL[1][1] + BILL[2][1] + BILL[3][1]) / 4]; }
  function pill(g, txt, p, o) {
    o = o || {};
    g.save();
    g.font = '700 13px ' + V.FONT_EN; g.direction = 'ltr';
    var w = g.measureText(txt).width + 26;
    g.translate(p[0], p[1]); if (o.rot) { g.rotate(o.rot); } if (o.s) { g.scale(o.s, o.s); }
    V.rr(g, -w / 2, -15, w, 30, 15);
    g.fillStyle = V.vgrad(g, -w / 2, -15, w / 2, 15, '#a855f7', '#6d28d9'); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.fill();
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 1);
    g.restore();
  }

  // ---------------------------------------------------------------- Camera Tracker: points appear, then the solve
  P.cameraTrack = {
    dur: function () { return DUR + 1; },
    draw: function (g, env) {
      var t = env.t, c = camAt(t), u = clamp(t / (DUR * 0.7), 0, 1), size = num(env.p.pointSize, 100) / 100;
      env.backdrop(g, false);
      g.save(); camXf(g, c); shotDraw(g); g.restore();
      // track points: features found frame by frame (the shot's lamps, windows and edges)
      var n = Math.round(90 * u), cols = ['#fde68a', '#a7f3d0', '#c4b5fd', '#f0abfc', '#93c5fd'];
      for (var i = 0; i < n; i++) {
        var fx = -40 + WIN[i % WIN.length] * (W + 80), fy = 30 + WIN[(i * 7 + 3) % WIN.length] * (H * 0.85);
        var q = toSt([fx, fy], c);
        cross(g, q, 3.2 * size, cols[i % cols.length]);
      }
      // the solved ground plane and a target on it
      if (u >= 1) {
        var k = clamp((t - DUR * 0.7) / 0.5, 0, 1), cen = toSt([W * 0.62, H * 0.84], c);
        g.save(); g.globalAlpha = k; g.translate(cen[0], cen[1]); g.scale(1, 0.32);
        g.strokeStyle = '#f0abfc'; g.lineWidth = 3;
        for (var r = 1; r <= 3; r++) { g.beginPath(); g.arc(0, 0, 18 * r * size, 0, TAU); g.stroke(); }
        g.restore();
      }
      var label = u < 1 ? (u < 0.75 ? 'Analyzing ' + Math.round(u / 0.75 * 100) + '%' : 'Solving camera') : 'Solved  - ' + ['Fixed', 'Variable zoom', 'Angle ' + num(env.p.angle, 40) + 'deg'][Math.max(0, ['fixed', 'zoom', 'angle'].indexOf(env.p.shot))];
      caption(g, label, 14, 14);
      g.save(); V.rr(g, 14, H - 18, W - 28, 6, 3); g.fillStyle = 'rgba(10,6,24,.55)'; g.fill();
      V.rr(g, 14, H - 18, (W - 28) * u, 6, 3); g.fillStyle = '#c084fc'; g.fill(); g.restore();
    }
  };

  // ---------------------------------------------------------------- Point Tracker: boxes on 1, 2 or 4 features
  P.motionTrack = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, c = camAt(t), p = env.p, f = clamp(num(p.size, 60), 16, 300) * 0.32 + 6, sp = num(p.spread, 20) / 20;
      env.backdrop(g, false);
      g.save(); camXf(g, c); shotDraw(g); g.restore();
      var bc = billCenter(), pts;
      if (p.kind === 'corners') { pts = BILL.map(function (q) { return lerp2(bc, q, clamp(sp, 0.4, 1.6)); }); }
      else if (p.kind === 'rotscale') { pts = [lerp2(LAMPS[0], [W / 2, LAMPS[0][1]], 1 - clamp(sp, 0.4, 1.6) * 0.5), lerp2(LAMPS[1], [W / 2, LAMPS[1][1]], 1 - clamp(sp, 0.4, 1.6) * 0.5)]; }
      else { pts = [bc]; }
      // trail of the first point over the last second
      g.save(); g.fillStyle = 'rgba(253,230,138,.8)';
      for (var k = 1; k <= 16; k++) { var q = toSt(pts[0], camAt(t - k * 0.06)); g.globalAlpha = 1 - k / 17; g.beginPath(); g.arc(q[0], q[1], 1.6, 0, TAU); g.fill(); }
      g.restore();
      var cols = ['#fde68a', '#a7f3d0', '#93c5fd', '#f0abfc'];
      pts.forEach(function (q, i) { trackBox(g, toSt(q, c), f, f * 2.2, cols[i]); });
      if (pts.length > 1) {
        g.save(); g.strokeStyle = 'rgba(253,230,138,.5)'; g.setLineDash([3, 4]); g.beginPath();
        pts.forEach(function (q, i) { var s = toSt(q, c); if (i) { g.lineTo(s[0], s[1]); } else { g.moveTo(s[0], s[1]); } });
        g.stroke(); g.restore();
      }
      caption(g, 'Track Point x' + pts.length, 14, 14);
    }
  };

  // ---------------------------------------------------------------- Stabilizer: original | stabilized
  P.stabilize = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, p = env.p, raw = camAt(t), s = clamp(num(p.smoothness, 50), 0, 300) / 100;
      var st = p.result === 'still' ? { dx: 0, dy: 0, r: 0, s: 1.07 } : { dx: Math.sin(t * 0.9) * 42 * (1 - Math.min(s, 1) * 0.6), dy: Math.sin(t * 0.6 + 1) * 12 * (1 - Math.min(s, 1) * 0.6), r: Math.sin(t * 0.55) * 2.4 * (1 - Math.min(s, 1)), s: 1.07 };
      // stabilizing = the shot moved back by the shake that was removed; the framing handles the edges it uncovers
      var fix = { dx: st.dx - raw.dx, dy: st.dy - raw.dy, r: st.r - raw.r };
      var zoom = p.framing === 'autoscale' ? Math.min(num(p.maxScale, 150) / 100, 1.14) : (p.framing === 'crop' ? 1.12 : 1);
      env.backdrop(g, false);
      var half = W / 2;
      [0, 1].forEach(function (side) {
        g.save();
        g.beginPath(); g.rect(side * half, 0, half, H); g.clip();
        g.fillStyle = '#000'; g.fillRect(side * half, 0, half, H);
        if (side === 1) {
          g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-W / 2, -H / 2);
          g.translate(W / 2 + fix.dx, H / 2 + fix.dy); g.rotate(fix.r * Math.PI / 180); g.translate(-W / 2, -H / 2);
          if (p.framing === 'edges') { g.save(); g.filter = 'blur(6px)'; g.translate(W / 2, H / 2); g.scale(1.25, 1.25); g.translate(-W / 2, -H / 2); camXf(g, raw); shotDraw(g); g.restore(); }
        }
        camXf(g, raw); shotDraw(g);
        g.restore();
      });
      g.save(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(half - 1, 0, 2, H); g.restore();
      caption(g, 'Original', 12, 12); caption(g, p.result === 'still' ? 'No motion' : 'Smooth motion', half + 12, 12);
    }
  };

  // ---------------------------------------------------------------- Smooth Track: the raw path and the smoothed one
  function jitter(i) { return Math.sin(i * 0.21) * 60 + (WIN[i % WIN.length] - 0.5) * 34 + (WIN[(i * 3 + 7) % WIN.length] - 0.5) * 18; }
  P.trackSmooth = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var r = clamp(Math.round(num(env.p.amount, 3)), 1, 15), N = 120, x0 = 40, x1 = W - 40, ym = H * 0.5;
      env.backdrop(g, false);
      var raw = [], sm = [], i, k;
      for (i = 0; i < N; i++) { raw.push(jitter(i)); }
      for (i = 0; i < N; i++) { var m = Math.min(r, i, N - 1 - i), s = 0; for (k = i - m; k <= i + m; k++) { s += raw[k]; } sm.push(s / (2 * m + 1)); }
      function path(a, col, w) {
        g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath();
        for (var j = 0; j < N; j++) { var x = x0 + (x1 - x0) * j / (N - 1), y = ym - a[j]; if (j) { g.lineTo(x, y); } else { g.moveTo(x, y); } }
        g.stroke(); g.restore();
      }
      path(raw, 'rgba(196,181,253,.35)', 1.4);
      path(sm, '#c084fc', 2.6);
      var u = (env.t / DUR) % 1, j2 = Math.min(N - 1, Math.floor(u * N)), px = x0 + (x1 - x0) * j2 / (N - 1);
      g.save(); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(px - 0.5, 30, 1, H - 60);
      g.fillStyle = 'rgba(196,181,253,.6)'; g.beginPath(); g.arc(px, ym - raw[j2], 3, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(px, ym - sm[j2], 4.5, 0, TAU); g.fill(); g.restore();
      caption(g, 'Raw', 14, 14); caption(g, 'Smoothed (' + r + 'f)', 58, 14);
    }
  };

  // ---------------------------------------------------------------- Attach to Track: a label rides on the billboard
  function trackedAngle(c0, c) { return (c.r - c0.r) * Math.PI / 180; }
  P.attachToTrack = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, p = env.p, c = camAt(t), c0 = camAt(0), s = clamp(num(p.strength, 100), 0, 200) / 100;
      env.backdrop(g, false);
      g.save(); camXf(g, c); shotDraw(g); g.restore();
      var anchor = [BILL[1][0] + 26, BILL[1][1] - 40], a = toSt(anchor, c), b = toSt(anchor, c0), home = [b[0], b[1]];
      var at = [home[0] + (a[0] - b[0]) * s, home[1] + (a[1] - b[1]) * s];
      var tp = toSt(billCenter(), c);
      cross(g, tp, 5);
      g.save(); g.strokeStyle = 'rgba(253,230,138,.55)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(tp[0], tp[1]); g.lineTo(at[0], at[1]); g.stroke(); g.restore();
      pill(g, 'Open 24/7', at, { rot: p.rotate ? trackedAngle(c0, c) * s : 0, s: p.scale ? 1 + (c.s / c0.s - 1) * s : 1 });
    }
  };

  // ---------------------------------------------------------------- Track Null: the null and a child parented to it
  P.trackNull = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, p = env.p, c = camAt(t), c0 = camAt(0);
      env.backdrop(g, false);
      g.save(); camXf(g, c); shotDraw(g); g.restore();
      var n = toSt(LAMPS[1], c), rot = p.rotate ? trackedAngle(c0, c) : 0, sc = p.scale ? c.s / c0.s : 1;
      g.save(); g.translate(n[0], n[1]); g.rotate(rot); g.scale(sc, sc);
      g.strokeStyle = '#f87171'; g.lineWidth = 2; g.strokeRect(-11, -11, 22, 22);
      g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(0, -6); g.lineTo(0, 6); g.stroke();
      g.setLineDash([3, 3]); g.strokeStyle = 'rgba(248,113,113,.7)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, 64); g.stroke();
      g.restore();
      var child = [n[0] + (-90 * Math.cos(rot) - 64 * Math.sin(rot)) * sc, n[1] + (-90 * Math.sin(rot) + 64 * Math.cos(rot)) * sc];
      pill(g, 'Child layer', child, { rot: rot, s: sc });
      caption(g, 'Track Null', 14, 14);
    }
  };

  // ---------------------------------------------------------------- Screen Replace: a design pinned to the billboard
  var uiCanvas = null;
  function uiImage(env) {
    if (uiCanvas && uiCanvas._px === env.px) { return uiCanvas; }
    var cw = 240, ch = 150, cv = document.createElement('canvas');
    cv.width = cw * env.px; cv.height = ch * env.px; cv._px = env.px;
    var x = cv.getContext('2d'); x.scale(env.px, env.px);
    V.card(x, 0, 0, cw, ch, { kind: 'chart', title: 'SaaSFlow', px: env.px, shadow: false, seed: 3 });
    uiCanvas = cv;
    return cv;
  }
  // image onto a quad (UL, UR, LL, LR) as two affine triangles
  function quadImage(g, img, iw, ih, q) {
    function tri(s0, s1, s2, d0, d1, d2) {
      g.save();
      g.beginPath(); g.moveTo(d0[0], d0[1]); g.lineTo(d1[0], d1[1]); g.lineTo(d2[0], d2[1]); g.closePath(); g.clip();
      var den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
      var a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den;
      var b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
      var cc = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
      var d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
      g.transform(a, b, cc, d, d0[0] - a * s0[0] - cc * s0[1], d0[1] - b * s0[0] - d * s0[1]);
      g.drawImage(img, 0, 0, iw, ih);
      g.restore();
    }
    tri([0, 0], [iw, 0], [0, ih], q[0], q[1], q[2]);
    tri([iw, 0], [iw, ih], [0, ih], q[1], q[3], q[2]);
  }
  P.trackCornerPin = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, p = env.p, c = camAt(t), grow = num(p.grow, 0) * 0.4;
      env.backdrop(g, false);
      g.save(); camXf(g, c); shotDraw(g); g.restore();
      var q = BILL.map(function (b) { return toSt(b, c); }), m = [0, 0];
      q.forEach(function (v) { m[0] += v[0] / 4; m[1] += v[1] / 4; });
      q = q.map(function (v) { var dx = v[0] - m[0], dy = v[1] - m[1], l = Math.hypot(dx, dy) || 1; return [v[0] + dx / l * grow, v[1] + dy / l * grow]; });
      quadImage(g, uiImage(env), 240, 150, q);
      var order = p.order === 'cw' ? ['1', '2', '4', '3'] : ['1', '2', '3', '4'];
      q.forEach(function (v, i) {
        g.save(); g.fillStyle = '#fde68a'; g.beginPath(); g.arc(v[0], v[1], 7, 0, TAU); g.fill();
        g.fillStyle = '#1e1040'; g.font = '700 9px ' + V.FONT_EN; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(order[i], v[0], v[1] + 0.5); g.restore();
      });
      caption(g, 'Corner pin', 14, 14);
    }
  };

  // ---------------------------------------------------------------- Lock On: the shot moves so the point stays put
  P.lockOn = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, p = env.p, c = camAt(t), c0 = camAt(0), s = clamp(num(p.strength, 100), 0, 100) / 100, z = clamp(num(p.zoom, 100), 100, 200) / 100;
      var pt = billCenter(), now = toSt(pt, c), then = toSt(pt, c0), goal = p.center ? [W / 2, H / 2] : then;
      var aim = [now[0] + (goal[0] - now[0]) * s, now[1] + (goal[1] - now[1]) * s];
      var rot = p.rotate ? -(c.r - c0.r) * s * Math.PI / 180 : 0, sc = (p.scale ? 1 + (c0.s / c.s - 1) * s : 1) * z;
      env.backdrop(g, false);
      g.save();
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.translate(aim[0], aim[1]); g.rotate(rot); g.scale(sc, sc); g.translate(-now[0], -now[1]);
      camXf(g, c); shotDraw(g);
      g.restore();
      cross(g, aim, 9, '#fde68a');
      g.save(); g.strokeStyle = 'rgba(253,230,138,.6)'; g.lineWidth = 1.5; g.beginPath(); g.arc(aim[0], aim[1], 16, 0, TAU); g.stroke(); g.restore();
      caption(g, p.center ? 'Locked to centre' : 'Locked', 14, 14);
    }
  };

  // ---------------------------------------------------------------- Tracked Blur: the patch follows the face
  var pixCanvas = null;
  P.trackCensor = {
    dur: function () { return DUR; },
    draw: function (g, env) {
      var t = env.t, p = env.p, c = camAt(t), L = shotLayer(env, c);
      env.backdrop(g, false);
      env.blit(g, L);
      var f = toSt(FACE, c), w = clamp(num(p.width, 220), 10, 1200) * 0.24 * c.s, h = clamp(num(p.height, 260), 10, 1200) * 0.24 * c.s;
      f = [f[0] + num(p.offsetX, 0) * 0.3, f[1] + num(p.offsetY, 0) * 0.3];
      var amt = clamp(num(p.amount, 30), 1, 120), fe = clamp(num(p.feather, 24), 0, 200) * 0.12;
      // the patch on its own layer, then cut to the (feathered) shape
      var M = env.layer();
      if (p.style === 'bar') {
        M.fillStyle = p.color || '#000000'; M.fillRect(0, 0, W, H);
      } else if (p.style === 'pixelate') {
        var cell = Math.max(2, amt * 0.3), cw = Math.max(2, Math.round(W / cell)), ch = Math.max(2, Math.round(H / cell));
        if (!pixCanvas) { pixCanvas = document.createElement('canvas'); }
        pixCanvas.width = cw; pixCanvas.height = ch;
        var pc = pixCanvas.getContext('2d'); pc.imageSmoothingEnabled = true; pc.drawImage(L.canvas, 0, 0, cw, ch);
        M.imageSmoothingEnabled = false; M.drawImage(pixCanvas, 0, 0, W, H); M.imageSmoothingEnabled = true;
      } else {
        env.blit(M, L, { blur: amt * 0.22 });
      }
      M.save();
      M.globalCompositeOperation = 'destination-in';
      if (fe > 0.5) { M.filter = 'blur(' + (fe * env.px).toFixed(1) + 'px)'; }
      M.fillStyle = '#000'; M.beginPath();
      if (p.shape === 'rect') { M.rect(f[0] - w / 2, f[1] - h / 2, w, h); } else { M.ellipse(f[0], f[1], w / 2, h / 2, 0, 0, TAU); }
      M.fill();
      M.restore();
      env.blit(g, M);
      caption(g, ['Blur', 'Pixelate', 'Bar'][Math.max(0, ['blur', 'pixelate', 'bar'].indexOf(p.style))], 14, 14);
    }
  };
})();
