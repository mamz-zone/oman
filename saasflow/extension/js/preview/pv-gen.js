/* SaaSFlow previews - backgrounds (Gradient, Grid, Blobs), annotations (Arrow, Mark Around, Callout) and
 * animated shapes (Animated Shape, Wave Lines, Liquid Blob). The host rigs' math in comp pixels, drawn round
 * the stage centre at the comp's scale (env.k). */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, E = V.E, TAU = Math.PI * 2, D2R = Math.PI / 180;
  var CW = 1920, CH = 1080;
  var HINT_BG = ['Made the whole comp long, at the bottom of the layer stack.', 'تنعمل بطول الكومب كامل وتنحط أسفل كل الطبقات.'];
  var HINT_GEN = ['Made on the selected layer, or in the middle of the comp.', 'تُصنع فوق الطبقة المحددة أو في منتصف الكومب.'];

  function hash(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function rgb(h) { return V.hex2rgb(h); }
  function mixHex(a, b, k) { return V.css(V.mixRGB(rgb(a), rgb(b), clamp(k, 0, 1))); }
  // the comp (CW x CH) mapped onto the whole stage
  function comp(g, fn) { g.save(); g.scale(W / CW, H / CH); fn(g); g.restore(); }
  // a sample card over a background, to show it sits behind the content
  function content(g, env) {
    g.save(); g.globalAlpha = 0.92;
    V.card(g, W / 2 - 120, H / 2 - 66, 240, 132, { kind: 'hero', title: env.text, px: env.px });
    g.restore();
  }
  // in / out / in-and-out progress of a draw-on (0 hidden .. 1 drawn), as decoProgress in the host
  function drawProg(p, t, t0, dur) {
    var d = Math.max(num(p.duration, 0.8), 0.01), z = p.easing || 'inout', m = p.mode || 'in';
    var pi = E(clamp((t - t0) / d, 0, 1), z), po = 1 - E(clamp((t - (dur - 0.3 - d)) / d, 0, 1), z);
    if (m === 'out') { return po; }
    if (m === 'inout') { return t < dur / 2 ? pi : po; }
    return pi;
  }
  // the first f of a polyline: [drawn points], tip and its direction
  function cut(pts, f) {
    var len = 0, seg = [], i;
    for (i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
    var left = len * clamp(f, 0, 1), out = [pts[0]], tip = pts[0], ang = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
    for (i = 1; i < pts.length; i++) {
      var q = seg[i - 1] > 0 ? Math.min(left / seg[i - 1], 1) : 1;
      ang = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
      tip = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q];
      out.push(tip);
      left -= seg[i - 1];
      if (left <= 0) { break; }
    }
    return { pts: out, tip: tip, ang: ang };
  }
  function poly(g, pts, closed) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { g.lineTo(pts[i][0], pts[i][1]); }
    if (closed) { g.closePath(); }
  }

  // ================================================================ backgrounds
  var grad4 = null;
  P.gradientBg = {
    hint: HINT_BG, dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, st = p.style || 'four', mo = p.motion || 'drift', c = Math.max(env.t, 0) * num(p.speed, 0.25), am = clamp(num(p.amount, 40), 0, 100) / 100;
      var cols = [p.color1 || '#7c3aed', p.color2 || '#ec4899', p.color3 || '#0ea5e9', p.color4 || '#1e1b4b'].map(rgb);
      if (st === 'four') {
        var base = [[0.12, 0.15], [0.88, 0.12], [0.15, 0.88], [0.86, 0.85]], ph = [0, 0.27, 0.53, 0.79];
        var pts = base.map(function (b, i) {
          var x = b[0], y = b[1];
          if (mo === 'drift') { x += am * 0.22 * Math.sin(TAU * (c + ph[i])); y += am * 0.22 * Math.cos(TAU * (c * 0.8 + ph[i] * 1.7)); }
          if (mo === 'rotate') { var a = TAU * c * am, dx = x - 0.5, dy = (y - 0.5) * CH / CW; x = 0.5 + dx * Math.cos(a) - dy * Math.sin(a); y = 0.5 + (dx * Math.sin(a) + dy * Math.cos(a)) * CW / CH; }
          if (mo === 'pulse') { var k = 1 + am * 0.6 * Math.sin(TAU * (c + ph[i] * 0.5)); x = 0.5 + (x - 0.5) * k; y = 0.5 + (y - 0.5) * k; }
          return [x * 96, y * 54];
        });
        // inverse-distance weights on a small grid, smoothed up to the stage (as the 4-Color Gradient effect)
        if (!grad4) { grad4 = document.createElement('canvas'); grad4.width = 96; grad4.height = 54; }
        var gx = grad4.getContext('2d'), im = gx.createImageData(96, 54), ex = clamp(1 + 200 / Math.max(num(p.blend, 100), 1), 1.2, 8);
        for (var y = 0; y < 54; y++) {
          for (var x = 0; x < 96; x++) {
            var ws = 0, r = 0, gg = 0, b = 0;
            for (var i = 0; i < 4; i++) {
              var d = Math.hypot(x - pts[i][0], y - pts[i][1]) / 110 + 0.02, w = Math.pow(1 / d, ex);
              ws += w; r += cols[i][0] * w; gg += cols[i][1] * w; b += cols[i][2] * w;
            }
            var o = (y * 96 + x) * 4;
            im.data[o] = r / ws; im.data[o + 1] = gg / ws; im.data[o + 2] = b / ws; im.data[o + 3] = 255;
          }
        }
        gx.putImageData(im, 0, 0);
        g.save(); g.imageSmoothingEnabled = true; g.drawImage(grad4, 0, 0, W, H); g.restore();
      } else {
        var cx = W / 2, cy = H / 2, ang = num(p.angle, 35) * D2R, L = Math.hypot(W, H) / 2, gr;
        if (mo === 'drift') { cx += am * W * 0.2 * Math.sin(TAU * c); cy += am * H * 0.2 * Math.cos(TAU * c * 0.8); }
        if (mo === 'rotate') { ang += TAU * c * am; }
        if (mo === 'pulse') { L *= 1 + am * 0.5 * Math.sin(TAU * c); }
        if (st === 'radial') { gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(L, 1)); }
        else { gr = g.createLinearGradient(cx - Math.cos(ang) * L, cy - Math.sin(ang) * L, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L); }
        gr.addColorStop(0, V.css(cols[0])); gr.addColorStop(1, V.css(cols[1]));
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
      var gn = clamp(num(p.grain, 4), 0, 30) / 100;
      if (gn > 0) {
        g.save(); var fr = Math.floor(env.t * 24);
        for (var n = 0; n < 900; n++) { var v = hash(n * 3.1 + fr * 0.77); g.fillStyle = v > 0.5 ? 'rgba(255,255,255,' + (gn * 1.6).toFixed(3) + ')' : 'rgba(0,0,0,' + (gn * 1.6).toFixed(3) + ')'; g.fillRect(hash(n + fr * 1.3) * W, hash(n * 7.7 + fr) * H, 1.2, 1.2); }
        g.restore();
      }
      content(g, env);
    }
  };
  P.gridBg = {
    hint: HINT_BG, dur: function () { return 5; },
    draw: function (g, env) {
      var p = env.p, st = p.style || 'lines', sp = Math.max(num(p.spacing, 80), 1), sz = Math.max(num(p.size, 1.5), CW / W * 0.9);
      var sc = p.scroll || 'up', o = sc === 'none' ? 0 : (Math.max(env.t, 0) * num(p.speed, 30)) % sp;
      var ox = sc === 'left' ? -o : ((sc === 'right' || sc === 'diag') ? o : 0), oy = (sc === 'up' || sc === 'diag') ? -o : (sc === 'down' ? o : 0);
      comp(g, function (x) {
        if (p.backdrop !== false) { x.fillStyle = p.bgColor || '#0b0716'; x.fillRect(0, 0, CW, CH); }
        x.save(); x.globalAlpha = clamp(num(p.opacity, 22), 0, 100) / 100; x.fillStyle = p.color || '#a78bfa';
        var nx = Math.ceil(CW / sp) + 3, ny = Math.ceil(CH / sp) + 3, x0 = CW / 2 - (nx - 1) / 2 * sp + ox, y0 = CH / 2 - (ny - 1) / 2 * sp + oy, i, j;
        if (st === 'lines') {
          for (i = 0; i < nx; i++) { x.fillRect(x0 + i * sp - sz / 2, 0, sz, CH); }
          for (j = 0; j < ny; j++) { x.fillRect(0, y0 + j * sp - sz / 2, CW, sz); }
        } else {
          for (i = 0; i < nx; i++) {
            for (j = 0; j < ny; j++) {
              var cx = x0 + i * sp, cy = y0 + j * sp;
              if (st === 'dots') { x.beginPath(); x.arc(cx, cy, sz, 0, TAU); x.fill(); }
              else { x.fillRect(cx - sz * 3.5, cy - sz / 2, sz * 7, sz); x.fillRect(cx - sz / 2, cy - sz * 3.5, sz, sz * 7); }
            }
          }
        }
        x.restore();
      });
      content(g, env);
    }
  };
  P.blobsBg = {
    hint: HINT_BG, dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.count, 5)), 1, 8), sd = num(p.seed, 1) * 7.31, tv = clamp(num(p.travel, 35), 0, 100) / 100;
      var soft = Math.max(num(p.softness, 220), 0), op = clamp(num(p.opacity, 85), 0, 100) / 100;
      var cols = [p.color1 || '#7c3aed', p.color2 || '#ec4899', p.color3 || '#06b6d4'];
      comp(g, function (x) {
        if (p.backdrop !== false) { x.fillStyle = p.bgColor || '#0b0716'; x.fillRect(0, 0, CW, CH); }
        for (var i = 0; i < n; i++) {
          var s = sd + i * 4.17, h = function (k) { return hash(s + k * 1.37); };
          var c = Math.max(env.t, 0) * num(p.speed, 0.2) * (0.6 + 0.8 * h(3)), dd = Math.max(CW, CH) * num(p.size, 55) / 100 * (0.7 + 0.6 * h(4));
          // as the host: one band each down the frame, across it by the golden ratio
          var u = (hash(num(p.seed, 1) * 3.17) + i * 0.618034 + (h(1) - 0.5) * 0.15) % 1, v = (i + 0.5 + (h(2) - 0.5) * 0.5) / n;
          var bx = CW / 2 + (u - 0.5) * CW * 0.8 + tv * CW * 0.3 * Math.sin(TAU * (c + h(5)));
          var by = CH / 2 + (v - 0.5) * CH * 0.85 + tv * CH * 0.3 * Math.cos(TAU * (c * 0.8 + h(6)));
          var r = dd / 2 * (1 + 0.15 * Math.sin(TAU * c + i)), rr = r + soft * 1.2;
          var gr = x.createRadialGradient(bx, by, Math.max(r - soft * 1.2, 0), bx, by, rr);
          gr.addColorStop(0, V.rgba(cols[i % 3], op)); gr.addColorStop(1, V.rgba(cols[i % 3], 0));
          x.fillStyle = gr; x.beginPath(); x.arc(bx, by, rr, 0, TAU); x.fill();
        }
      });
      content(g, env);
    }
  };

  // ================================================================ annotations
  function arrowPts(p, fr) {
    var L = Math.max(num(p.length, 360), 1), a = num(p.angle, -25) * D2R, b = num(p.bend, 35) / 100, wb = Math.max(num(p.wobble, 0), 0);
    var ex = Math.cos(a) * L, ey = Math.sin(a) * L, cx = ex / 2 - Math.sin(a) * b * L / 2, cy = ey / 2 + Math.cos(a) * b * L / 2, pts = [];
    for (var i = 0; i <= 24; i++) {
      var u = i / 24, x = 2 * (1 - u) * u * cx + u * u * ex, y = 2 * (1 - u) * u * cy + u * u * ey;
      var w = (i > 0 && i < 24) ? wb * (hash(i * 3.3 + fr * 0.71) - 0.5) * 2 * Math.sin(Math.PI * u) : 0;
      pts.push([x - Math.sin(a) * w, y + Math.cos(a) * w]);
    }
    return pts;
  }
  P.arrowDraw = {
    hint: ['With a layer selected, the arrow points at it.', 'إذا حددت طبقة، السهم يتجه لها.'],
    dur: function (p) { var d = Math.max(num(p.duration, 0.8), 0.05); return clamp(num(p.start, 0.2) + (p.mode === 'in' || !p.mode ? d + 1.3 : 2 * d + 1.6), 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, pts = arrowPts(p, Math.floor(env.t * 8));
      var f = drawProg(p, env.t, num(p.start, 0.2), env.dur), th = Math.max(num(p.thickness, 7), 0.1), col = p.color || '#f0abfc', hs = Math.max(num(p.headSize, 30), 0.1);
      var minx = Math.min.apply(null, pts.map(function (q) { return q[0]; })), maxx = Math.max.apply(null, pts.map(function (q) { return q[0]; }));
      var miny = Math.min.apply(null, pts.map(function (q) { return q[1]; })), maxy = Math.max.apply(null, pts.map(function (q) { return q[1]; }));
      var z = clamp(Math.min(W * 0.75 / Math.max((maxx - minx) * env.k, 1), H * 0.6 / Math.max((maxy - miny) * env.k, 1)), 0.4, 3);
      K.layerBar(g, env, 0, env.dur);
      g.save(); g.translate(W / 2, H / 2 - 8); g.scale(env.k * z, env.k * z); g.translate(-(minx + maxx) / 2, -(miny + maxy) / 2);
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = th; g.lineCap = p.round === false ? 'butt' : 'round'; g.lineJoin = 'round';
      if (p.tailDot && f > 0.001) { g.beginPath(); g.arc(0, 0, th * 1.2, 0, TAU); g.fill(); }
      if (f > 0.001) {
        var c = cut(pts, f);
        if (p.dashed) { g.setLineDash([th * 2.2, th * 2]); }
        poly(g, c.pts, false); g.stroke(); g.setLineDash([]);
        if (p.head !== 'none') {
          var k = clamp(f / 0.15, 0, 1);
          g.save(); g.translate(c.tip[0], c.tip[1]); g.rotate(c.ang); g.scale(k, k);
          poly(g, [[-hs, -hs * 0.6], [0, 0], [-hs, hs * 0.6]], p.head === 'filled');
          if (p.head === 'filled') { g.fill(); }
          g.stroke(); g.restore();
        }
      }
      g.restore();
      if (Math.abs(z - 1) > 0.15) { X.tag(g, '×' + (Math.round(z * 4) / 4), W - 52, 12); }
    }
  };
  function markPts(p, R, s, fr, second) {
    var pd = num(p.padding, 24) * s, st = p.style || 'circle', wb = Math.max(num(p.wobble, 4), 0) * s, ov = clamp(num(p.overshoot, 14), 0, 60) / 100;
    var x0 = R.x - pd, x1 = R.x + R.w + pd, y0 = R.y - pd, y1 = R.y + R.h + pd, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var fz = p.boil ? fr : 0, J = function (i, k) { return wb > 0 ? wb * (hash(i * 7.13 + k * 3.1 + fz * 0.37) - 0.5) * 2 : 0; }, P2 = [], i;
    if (second) { return st === 'cross' ? [[x1 + J(1, 3), y0 + J(2, 3)], [cx + J(3, 3), cy + J(4, 3)], [x0 + J(5, 3), y1 + J(6, 3)]] : null; }
    if (st === 'circle') {
      var a0 = -100 * D2R, turn = TAU * (1 + ov), rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
      for (i = 0; i <= 48; i++) { var u = i / 48, a = a0 + turn * u, k = 1 + 0.07 * u; P2.push([cx + Math.cos(a) * rx * k + J(i, 1), cy + Math.sin(a) * ry * k + J(i, 2)]); }
    } else if (st === 'box') {
      var ox = (x1 - x0) * ov * 0.5;
      P2 = [[x0 + J(1, 1), y0 + J(1, 2)], [x1 + J(2, 1), y0 + J(2, 2)], [x1 + J(3, 1), y1 + J(3, 2)], [x0 + J(4, 1), y1 + J(4, 2)], [x0 + J(5, 1), y0 + J(5, 2)], [x0 + ox + J(6, 1), y0 + J(6, 2)]];
    } else if (st === 'underline') {
      var y = R.y + R.h + pd * 0.5;
      for (i = 0; i <= 12; i++) { var v = i / 12; P2.push([x0 + (x1 - x0) * v + J(i, 1) * 0.3, y - Math.sin(Math.PI * v) * (y1 - y0) * 0.04 + J(i, 2) * 0.5]); }
    } else if (st === 'strike') {
      P2 = [[R.x - pd * 0.3 + J(1, 1), cy + (y1 - y0) * 0.04 + J(1, 2)], [cx + J(2, 1), cy + J(2, 2)], [R.x + R.w + pd * 0.3 + J(3, 1), cy - (y1 - y0) * 0.04 + J(3, 2)]];
    } else {
      P2 = [[x0 + J(1, 1), y0 + J(1, 2)], [cx + J(2, 1), cy + J(2, 2)], [x1 + J(3, 1), y1 + J(3, 2)]];
    }
    return P2;
  }
  P.markAround = {
    dur: function (p) { var d = Math.max(num(p.duration, 0.8), 0.05); return clamp(0.4 + (p.mode === 'in' || !p.mode ? d + 1.4 : 2 * d + 1.8), 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, T = K.target(g, env), s = T.scale || 0.5, f = drawProg(p, env.t, 0.4, env.dur);
      K.drawTarget(g, env, T);
      K.layerBar(g, env, 0.4, env.dur);
      if (f <= 0.001) { return; }
      var fr = Math.floor(env.t * 8), a = markPts(p, T.rect, s, fr, false), b = markPts(p, T.rect, s, fr, true);
      var len = function (q) { var l = 0; for (var i = 1; i < q.length; i++) { l += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); } return l; };
      var la = len(a), lb = b ? len(b) : 0, done = f * (la + lb);
      g.save(); g.strokeStyle = p.color || '#f43f5e'; g.lineWidth = Math.max(num(p.thickness, 6) * s, 1); g.lineCap = 'round'; g.lineJoin = 'round';
      poly(g, cut(a, la > 0 ? done / la : 1).pts, false); g.stroke();
      if (b && done > la) { poly(g, cut(b, (done - la) / Math.max(lb, 0.001)).pts, false); g.stroke(); }
      g.restore();
    }
  };
  P.callout = {
    hint: ['The label is its own text layer: edit its words, font and colour as usual.', 'النص طبقة مستقلة: عدّل كلماته وخطه ولونه عادي.'],
    dur: function (p) { return clamp(num(p.start, 0.3) + Math.max(num(p.duration, 1), 0.1) + 1.6, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, dr = p.direction || 'ur', sx = (dr === 'ul' || dr === 'dl') ? -1 : 1, sy = (dr === 'ur' || dr === 'ul') ? -1 : 1;
      var ls = Math.max(num(p.labelSize, 36), 1), txt = env.text || 'New feature', fs = 100;
      g.save(); g.font = V.font(fs, 700, txt); var tw = g.measureText(txt).width * ls / 100; g.restore();
      var ex = sx * num(p.run, 90), ey = sy * num(p.rise, 140), shelf = Math.max(num(p.shelf, 220), tw + 24), fx = ex + sx * shelf;
      var d = Math.max(num(p.duration, 1), 0.01), t = env.t - num(p.start, 0.3), z = p.easing || 'expo';
      var kd = E(clamp(t / (d * 0.3), 0, 1), 'back'), kl = E(clamp((t - d * 0.15) / (d * 0.6), 0, 1), z), kb = E(clamp((t - d * 0.6) / (d * 0.4), 0, 1), z);
      var col = p.color || '#f0abfc', th = Math.max(num(p.thickness, 3), 0.1), dot = Math.max(num(p.dot, 16), 0);
      var minx = Math.min(0, fx), maxx = Math.max(0, fx), miny = Math.min(0, ey - ls * 1.1), maxy = Math.max(0, ey) + dot;
      var zz = clamp(Math.min(W * 0.8 / Math.max((maxx - minx) * env.k, 1), H * 0.62 / Math.max((maxy - miny) * env.k, 1)), 0.4, 2.5);
      K.layerBar(g, env, num(p.start, 0.3), env.dur);
      g.save(); g.translate(W / 2, H / 2 - 6); g.scale(env.k * zz, env.k * zz); g.translate(-(minx + maxx) / 2, -(miny + maxy) / 2);
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = th; g.lineCap = 'round'; g.lineJoin = 'round';
      if (p.pulse !== false && kd > 0) {
        var ph = (Math.max(env.t, 0) * 0.8) % 1;
        g.save(); g.globalAlpha = (1 - ph) * kd; g.beginPath(); g.arc(0, 0, dot / 2 * (1 + 2.2 * ph), 0, TAU); g.stroke(); g.restore();
      }
      if (kd > 0) { g.beginPath(); g.arc(0, 0, dot / 2 * kd, 0, TAU); g.fill(); }
      if (kl > 0.001) { poly(g, cut([[0, 0], [ex, ey], [fx, ey]], kl).pts, false); g.stroke(); }
      if (kb > 0.001) {
        g.globalAlpha = kb; g.font = V.font(ls, 700, txt); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        g.fillText(txt, (ex + fx) / 2, ey - 14 - ls * 0.15 + 16 * (1 - kb));
      }
      g.restore();
    }
  };

  // ================================================================ shapes
  function starPts(n, ro, ri, star) {
    var out = [], whole = Math.max(Math.floor(n), 3), m = star ? whole * 2 : whole, i;
    for (i = 0; i < m; i++) {
      var a = -Math.PI / 2 + TAU * i / m, r = star && (i % 2) ? ri : ro;
      out.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return out;
  }
  P.shapeAnim = {
    hint: HINT_GEN,
    dur: function (p) { var a = p.anim || 'pop'; return (a === 'pulse' || a === 'loop') ? 4 : clamp(num(p.start, 0.3) + Math.max(num(p.duration, 0.8), 0.05) + 1.3, 1.5, 8); },
    draw: function (g, env) {
      var p = env.p, sh = p.shape || 'star', sz = Math.max(num(p.size, 240), 0.1), an = p.anim || 'pop', z = p.easing || 'back';
      var d = Math.max(num(p.duration, 0.8), 0.01), t = env.t - num(p.start, 0.3), u = clamp(t / d, 0, 1), k = E(u, z), lp = Math.max(t, 0) * num(p.speed, 1);
      if (t < 0) { K.layerBar(g, env, num(p.start, 0.3), env.dur); return; }
      var n = clamp(num(p.points, 5), 3, 40);
      if (an === 'morph') { n = 3 + (n - 3) * clamp(k, 0, 1.2); }
      var sc = 1, rot = 0;
      if (an === 'pop' || an === 'spin') { sc = k; }
      if (an === 'pulse') { sc = (1 + 0.08 * Math.sin(TAU * lp)) * clamp(u * 3, 0, 1); }
      if (an === 'spin') { rot = -180 * (1 - k); }
      if (an === 'loop') { rot = 90 * lp; }
      var sw = Math.max(num(p.strokeWidth, 0), 0), drawing = an === 'draw' && u < 1, fillA = p.fill === false ? 0 : (an === 'draw' ? clamp((u - 0.6) / 0.4, 0, 1) : 1);
      if (drawing && sw === 0) { sw = Math.max(sz * 0.02, 2); }
      var rd = clamp(num(p.roundness, 8), 0, 100) / 100;
      K.layerBar(g, env, num(p.start, 0.3), env.dur);
      at(g, env, function (x) {
        x.rotate(rot * D2R); x.scale(Math.max(sc, 0.0001), Math.max(sc, 0.0001));
        var path = function () {
          if (sh === 'circle') { x.beginPath(); x.arc(0, 0, sz / 2, -Math.PI / 2, -Math.PI / 2 + TAU * (an === 'draw' ? clamp(k, 0, 1) : 1)); return; }
          if (sh === 'square') { V.rr(x, -sz / 2, -sz / 2, sz, sz, rd * sz / 2); return; }
          var pts = starPts(n, sz / 2, sz / 2 * clamp(num(p.inner, 48), 5, 100) / 100, sh === 'star');
          if (an === 'draw' && u < 1) { pts.push(pts[0]); poly(x, cut(pts, clamp(k, 0, 1)).pts, false); return; }
          poly(x, pts, true);
        };
        x.lineJoin = 'round'; x.lineCap = 'round';
        if (fillA > 0) { path(); x.globalAlpha = fillA; x.fillStyle = p.fillColor || '#a855f7'; x.fill(); x.globalAlpha = 1; }
        if (sw > 0) { path(); x.lineWidth = sw; x.strokeStyle = p.strokeColor || '#f0abfc'; x.stroke(); }
      }, [sz * 1.2, sz * 1.2]);
    }
  };
  function at(g, env, fn, size) {
    var z = 1;
    if (size) { z = clamp(Math.min(W * 0.62 / Math.max(size[0] * env.k, 1), H * 0.62 / Math.max(size[1] * env.k, 1)), 0.4, 3); z = Math.abs(z - 1) < 0.15 ? 1 : Math.round(z * 4) / 4; }
    g.save(); g.translate(W / 2, H / 2 - 8); g.scale(env.k * z, env.k * z); fn(g); g.restore();
    if (z !== 1) { X.tag(g, '×' + z, W - 52, 12); }
  }
  P.waveLines = {
    hint: HINT_GEN, dur: function () { return 5; },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.lines, 3)), 1, 6), w = Math.max(num(p.width, 1200), 1), A = num(p.amplitude, 60), wl = Math.max(num(p.wavelength, 420), 1);
      var st = p.style || 'sine', tt = Math.max(env.t, 0) * num(p.speed, 0.5), sp = num(p.spacing, 26), dOn = num(p.drawOn, 0.8);
      at(g, env, function (x) {
        x.lineWidth = Math.max(num(p.thickness, 4), 0.1); x.lineCap = 'round'; x.lineJoin = 'round';
        for (var i = 0; i < n; i++) {
          var ph = i * clamp(num(p.phase, 20), 0, 100) / 100, y0 = (i - (n - 1) / 2) * sp, pts = [];
          for (var j = 0; j <= 80; j++) {
            var u = j / 80, xx = -w / 2 + w * u, q = xx / wl - tt - ph, y;
            if (st === 'sine') { y = Math.sin(TAU * q); } else if (st === 'noise') { y = V.noise(q * 1.7 + i * 9.3) * 1.4; } else { var r = q - Math.floor(q) - 0.5; y = Math.exp(-r * r * 40) * 1.6 - 0.2; }
            pts.push([xx, y0 + A * (p.taper === false ? 1 : Math.sin(Math.PI * u)) * y]);
          }
          var f = dOn > 0 ? clamp((env.t - i * 0.08) / dOn, 0, 1) : 1;
          if (f <= 0.001) { continue; }
          x.strokeStyle = mixHex(p.color1 || '#a855f7', p.color2 || '#22d3ee', n > 1 ? i / (n - 1) : 0);
          poly(x, cut(pts, f).pts, false); x.stroke();
        }
      }, [w, Math.abs(A) * 2 + sp * n]);
    }
  };
  P.liquidBlob = {
    hint: HINT_GEN, dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.points, 8)), 4, 16), R = Math.max(num(p.size, 320), 1) / 2, wb = clamp(num(p.wobble, 22), 0, 80) / 100;
      var tt = Math.max(env.t, 0) * num(p.speed, 0.4), sd = num(p.seed, 1) * 13.7, sm = clamp(num(p.smooth, 100), 0, 150) / 100, pts = [], i;
      for (i = 0; i < n; i++) { var a = TAU * i / n, r = R * (1 + wb * V.noise(sd + i * 3.17 + tt)); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      var gl = clamp(num(p.glow, 30), 0, 100) / 100, fc = p.fillColor || '#a855f7', sw = Math.max(num(p.strokeWidth, 0), 0);
      at(g, env, function (x) {
        x.rotate(Math.max(env.t, 0) * num(p.spin, 8) * D2R);
        x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
        for (i = 0; i < n; i++) {
          var a0 = pts[i], a1 = pts[(i + 1) % n], pv = pts[(i + n - 1) % n], nx = pts[(i + 2) % n];
          var o = [(a1[0] - pv[0]) / 6 * sm, (a1[1] - pv[1]) / 6 * sm], iN = [(nx[0] - a0[0]) / 6 * sm, (nx[1] - a0[1]) / 6 * sm];
          x.bezierCurveTo(a0[0] + o[0], a0[1] + o[1], a1[0] - iN[0], a1[1] - iN[1], a1[0], a1[1]);
        }
        x.closePath();
        if (gl > 0) { x.shadowColor = p.fill === false ? (p.strokeColor || '#f0abfc') : fc; x.shadowBlur = R * 0.25 * gl * 1.5 * env.k * 3; }
        if (p.fill !== false) { x.fillStyle = fc; x.fill(); }
        if (sw > 0) { x.lineWidth = sw; x.strokeStyle = p.strokeColor || '#f0abfc'; x.stroke(); }
      }, [R * 2.6, R * 2.6]);
    }
  };
})();
