/* SaaSFlow previews - data charts (Bar, Donut / Pie, Line), infographics (Gauge, Steps, Pictogram) and 3D
 * (Cube, Point Cloud, 3D Stage, Perspective Grid). The host rigs' math in comp pixels, drawn round the stage
 * centre at the comp's scale (env.k); 3D pieces through After Effects' default camera. */
(function () {
  'use strict';
  var SF = window.SF, V = SF.pv, K = SF.pvk, X = SF.pvkit, P = SF.previews;
  var W = V.W, H = V.H, clamp = V.clamp, num = V.num, E = V.E, TAU = Math.PI * 2, D2R = Math.PI / 180;
  var HINT_DATA = ['Every value is a slider on the chart layer: type it, keyframe it or link it with an expression.', 'كل قيمة شريط تحكم على طبقة المخطط: اكتبها أو حط لها كيفريمات أو اربطها بتعبير.'];

  function rgb(h) { return V.hex2rgb(h); }
  function mixHex(a, b, k) { return V.css(V.mixRGB(rgb(a), rgb(b), clamp(k, 0, 1))); }
  function vals(p, n, def) { var o = [], i; for (i = 0; i < n; i++) { o.push(num(p['v' + (i + 1)], def[i])); } return o; }
  // the number as the host's labels show it (sfFmt)
  function fmt(v, d, u) {
    var s = v.toFixed(clamp(Math.round(num(d, 0)), 0, 3));
    if (u === 'pct') { return s + '%'; }
    if (u === 'usd') { return '$' + s; }
    if (u === 'k') { return s + 'k'; }
    if (u === 'm') { return s + 'M'; }
    return s;
  }
  // draw fn round the stage centre at the comp's scale, zoomed (and tagged) when the object would be tiny or huge
  function at(g, env, fn, size) {
    var z = 1;
    if (size) { z = clamp(Math.min(W * 0.7 / Math.max(size[0] * env.k, 1), H * 0.66 / Math.max(size[1] * env.k, 1)), 0.4, 3); z = Math.abs(z - 1) < 0.15 ? 1 : Math.round(z * 4) / 4; }
    g.save(); g.translate(W / 2, H / 2 - 10); g.scale(env.k * z, env.k * z); fn(g); g.restore();
    if (z !== 1) { X.tag(g, '×' + z, W - 52, 12); }
  }
  function label(g, txt, x, y, size, a) {
    if (!(a > 0.004)) { return; }
    g.save(); g.globalAlpha = clamp(a, 0, 1); g.font = V.font(Math.max(size, 1), 700, txt); g.fillStyle = '#ffffff';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y); g.restore();
  }
  function ramp(g, env, st, d) { K.layerBar(g, env, 0, env.dur, [[st, st + d]]); }

  // ================================================================ charts
  P.barChart = {
    hint: HINT_DATA,
    dur: function (p) { var n = clamp(Math.round(num(p.bars, 5)), 1, 8); return clamp(num(p.start, 0.3) + num(p.duration, 0.9) + num(p.stagger, 0.08) * (n - 1) + 1.4, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.bars, 5)), 1, 8), vs = vals(p, 8, [42, 68, 55, 90, 74, 60, 35, 80]), i;
      var mx = num(p.max, 0);
      if (mx <= 0) { mx = 0; for (i = 0; i < n; i++) { mx = Math.max(mx, vs[i]); } }
      mx = Math.max(mx, 0.0001);
      var bw0 = Math.max(num(p.width, 900), 1), bh0 = Math.max(num(p.height, 440), 1), hz = p.orient === 'h';
      var slot = (hz ? bh0 : bw0) / n, bw = slot * (1 - clamp(num(p.gap, 30), 0, 90) / 100), rd = Math.max(num(p.roundness, 10), 0);
      var st = num(p.start, 0.3), d = Math.max(num(p.duration, 0.9), 0.01), sg = Math.max(num(p.stagger, 0.08), 0), ls = num(p.labelSize, 30);
      ramp(g, env, st, d + sg * (n - 1));
      at(g, env, function (x) {
        var G = Math.max(Math.round(num(p.gridLines, 4)), 0), j;
        x.fillStyle = p.gridColor || '#a78bfa';
        x.globalAlpha = 0.3;
        for (j = 1; j <= G; j++) { if (hz) { x.fillRect(-bw0 / 2 + bw0 * j / G - 0.75, -bh0 / 2, 1.5, bh0); } else { x.fillRect(-bw0 / 2, bh0 / 2 - bh0 * j / G - 0.75, bw0, 1.5); } }
        x.globalAlpha = p.baseline === false ? 0 : 0.7;
        if (hz) { x.fillRect(-bw0 / 2 - 1.5, -bh0 / 2 - 12, 3, bh0 + 24); } else { x.fillRect(-bw0 / 2 - 12, bh0 / 2 - 1.5, bw0 + 24, 3); }
        x.globalAlpha = 1;
        for (i = 0; i < n; i++) {
          var k = E(clamp((env.t - st - i * sg) / d, 0, 1), p.easing || 'back');
          var L = Math.max((hz ? bw0 : bh0) * clamp(vs[i] / mx, 0, 1.5) * k, 0), c = -(hz ? bh0 : bw0) / 2 + slot * (i + 0.5);
          if (p.track) {
            if (hz) { V.rr(x, -bw0 / 2, c - bw / 2, bw0, bw, Math.min(rd, bw / 2)); } else { V.rr(x, c - bw / 2, -bh0 / 2, bw, bh0, Math.min(rd, bw / 2)); }
            x.fillStyle = p.trackColor || '#2a2338'; x.fill();
          }
          if (L > 0.01) {
            var r = Math.min(rd, bw / 2, L / 2);
            if (hz) { V.rr(x, -bw0 / 2, c - bw / 2, L, bw, r); } else { V.rr(x, c - bw / 2, bh0 / 2 - L, bw, L, r); }
            x.fillStyle = mixHex(p.color1 || '#7c3aed', p.color2 || '#f0abfc', n > 1 ? i / (n - 1) : 0); x.fill();
          }
          if (p.labels !== false) {
            var txt = fmt(vs[i] * clamp(k, 0, 1), p.decimals, p.unit);
            x.save(); x.font = V.font(ls, 700, txt); var tw = x.measureText(txt).width; x.restore();
            if (hz) { label(x, txt, -bw0 / 2 + L + 14 + tw / 2, c, ls, k * 3); } else { label(x, txt, c, bh0 / 2 - L - 12 - ls * 0.5, ls, k * 3); }
          }
        }
      }, [bw0 + 80, bh0 + 90]);
    }
  };

  P.donutChart = {
    hint: HINT_DATA,
    dur: function (p) { return clamp(num(p.start, 0.3) + num(p.duration, 1.4) + 1.4, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.slices, 4)), 1, 6), vs = vals(p, 6, [40, 25, 20, 15, 10, 5]), i;
      var cols = [p.c1 || '#7c3aed', p.c2 || '#a855f7', p.c3 || '#ec4899', p.c4 || '#f59e0b', p.c5 || '#22d3ee', p.c6 || '#10b981'];
      var tot = 0; for (i = 0; i < n; i++) { tot += Math.max(vs[i], 0); } tot = Math.max(tot, 0.0001);
      var sz = Math.max(num(p.size, 420), 1), pie = p.style === 'pie', th = pie ? sz / 2 : clamp(num(p.thickness, 70), 0.5, sz / 2), r = (sz - th) / 2;
      var st = num(p.start, 0.3), d = Math.max(num(p.duration, 1.4), 0.01), u = clamp((env.t - st) / d, 0, 1), z = p.easing || 'inout', k = clamp(E(u, z), 0, 1);
      var gr = p.grow || 'sweep', gp = n > 1 ? clamp(num(p.gap, 2), 0, 30) / 360 / 2 : 0, rot = num(p.rotation, 0);
      ramp(g, env, st, d);
      at(g, env, function (x) {
        x.lineWidth = th;
        if (p.track !== false) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.strokeStyle = p.trackColor || '#2a2338'; x.lineCap = 'butt'; x.stroke(); }
        var a = 0;
        for (i = 0; i < n; i++) {
          var a0 = a / tot, b0 = a0 + Math.max(vs[i], 0) / tot, end = b0, sc = 1;
          a += Math.max(vs[i], 0);
          if (gr === 'sweep') { end = Math.min(b0, k); }
          if (gr === 'seq') { end = a0 + (b0 - a0) * clamp(E(clamp(u * n - i, 0, 1), z), 0, 1); }
          if (gr === 'pop') { sc = E(clamp((u * (n + 1) - i) / 2, 0, 1), 'back'); }
          var s0 = a0 + gp, e0 = Math.max(a0 + gp, end - gp);
          if (e0 - s0 < 0.0001 || sc <= 0.001) { continue; }
          x.save(); x.scale(sc, sc);
          x.beginPath(); x.arc(0, 0, r, (-90 + rot + 360 * clamp(s0, 0, 1)) * D2R, (-90 + rot + 360 * clamp(e0, 0, 1)) * D2R);
          x.lineCap = p.round ? 'round' : 'butt'; x.strokeStyle = cols[i]; x.stroke();
          x.restore();
        }
        if (p.center !== 'none') {
          var kl = gr === 'sweep' ? k : u, f = Math.max(vs[0], 0) / tot;
          var txt = p.center === 'total' ? fmt(tot * kl, p.decimals, p.unit) : fmt(100 * f * kl, p.decimals, 'pct');
          label(x, txt, 0, 0, num(p.labelSize, 80), u * 3);
        }
      }, [sz + 40, sz + 40]);
    }
  };

  P.lineChart = {
    hint: HINT_DATA,
    dur: function (p) { return clamp(num(p.start, 0.3) + num(p.duration, 1.6) + 1.2, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.points, 7)), 2, 10), vs = vals(p, 10, [20, 35, 28, 52, 46, 70, 64, 88, 80, 95]), i, j;
      var mn = num(p.min, 0), mx = num(p.max, 0);
      if (mx <= mn) { mx = mn; for (i = 0; i < n; i++) { mx = Math.max(mx, vs[i]); } }
      if (mx - mn < 0.000001) { mx = mn + 1; }
      var cw = Math.max(num(p.width, 900), 1), ch = Math.max(num(p.height, 400), 1), sm = p.smooth === false ? 0 : 1;
      var pt = function (q) { q = clamp(q, 0, n - 1); return [-cw / 2 + cw * q / (n - 1), ch / 2 - ch * clamp((vs[q] - mn) / (mx - mn), -0.25, 1.25)]; };
      var tg = function (q) { var a = pt(q - 1), b = pt(q + 1), dv = (q === 0 || q === n - 1) ? 3 : 6; return [(b[0] - a[0]) / dv * sm, (b[1] - a[1]) / dv * sm]; };
      var st = num(p.start, 0.3), d = Math.max(num(p.duration, 1.6), 0.01), k = clamp(E(clamp((env.t - st) / d, 0, 1), p.easing || 'inout'), 0, 1), xc = -cw / 2 + cw * k;
      // the curve sampled, then cut where it crosses xc
      var pts = [pt(0)];
      for (i = 1; i < n; i++) {
        var p0 = pt(i - 1), p1 = pt(i), t0 = tg(i - 1), t1 = tg(i), c1 = [p0[0] + t0[0], p0[1] + t0[1]], c2 = [p1[0] - t1[0], p1[1] - t1[1]];
        for (j = 1; j <= 24; j++) {
          var s = j / 24, m = 1 - s;
          pts.push([m * m * m * p0[0] + 3 * m * m * s * c1[0] + 3 * m * s * s * c2[0] + s * s * s * p1[0], m * m * m * p0[1] + 3 * m * m * s * c1[1] + 3 * m * s * s * c2[1] + s * s * s * p1[1]]);
        }
      }
      var drawn = [pts[0]], head = pts[0];
      for (i = 1; i < pts.length; i++) {
        if (pts[i][0] <= xc) { drawn.push(pts[i]); head = pts[i]; continue; }
        var a = pts[i - 1], q = clamp((xc - a[0]) / Math.max(pts[i][0] - a[0], 0.0001), 0, 1);
        head = [a[0] + (pts[i][0] - a[0]) * q, a[1] + (pts[i][1] - a[1]) * q]; drawn.push(head); break;
      }
      ramp(g, env, st, d);
      at(g, env, function (x) {
        var G = Math.max(Math.round(num(p.gridLines, 4)), 0);
        x.fillStyle = p.gridColor || '#a78bfa'; x.globalAlpha = 0.3;
        for (j = 1; j <= G; j++) { x.fillRect(-cw / 2, ch / 2 - ch * j / G - 0.75, cw, 1.5); }
        x.globalAlpha = 1;
        if (p.area !== false && k > 0.001) {
          x.beginPath(); x.moveTo(drawn[0][0], drawn[0][1]);
          for (i = 1; i < drawn.length; i++) { x.lineTo(drawn[i][0], drawn[i][1]); }
          x.lineTo(head[0], ch / 2); x.lineTo(-cw / 2, ch / 2); x.closePath();
          x.globalAlpha = clamp(num(p.areaOpacity, 35), 0, 100) / 100; x.fillStyle = p.areaColor || '#7c3aed'; x.fill(); x.globalAlpha = 1;
        }
        x.beginPath(); x.moveTo(drawn[0][0], drawn[0][1]);
        for (i = 1; i < drawn.length; i++) { x.lineTo(drawn[i][0], drawn[i][1]); }
        x.lineWidth = Math.max(num(p.thickness, 6), 0.1); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = p.color || '#c084fc'; x.stroke();
        var ds = Math.max(num(p.dotSize, 14), 0);
        if (p.dots !== false) {
          for (i = 0; i < n; i++) {
            var pi = pt(i), pop = E(clamp((xc - pi[0]) / (cw * 0.05) + 0.0001, 0, 1), 'back');
            if (pop <= 0) { continue; }
            x.beginPath(); x.arc(pi[0], pi[1], ds / 2 * pop, 0, TAU); x.fillStyle = p.dotColor || '#ffffff'; x.fill();
            x.lineWidth = Math.max(num(p.thickness, 6), 0.5) * 0.6; x.strokeStyle = p.color || '#c084fc'; x.stroke();
          }
        }
        if (k > 0.001 && k < 0.999) { x.beginPath(); x.arc(head[0], head[1], ds * 1.3 / 2, 0, TAU); x.fillStyle = p.color || '#c084fc'; x.fill(); }
      }, [cw + 60, ch + 60]);
    }
  };

  // ================================================================ infographics
  P.gauge = {
    hint: HINT_DATA,
    dur: function (p) { return clamp(num(p.start, 0.3) + num(p.duration, 1.6) + 1.2, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, mn = num(p.min, 0), mx = num(p.max, 100);
      if (mx - mn < 0.000001) { mx = mn + 1; }
      var f0 = clamp((num(p.value, 72) - mn) / (mx - mn), 0, 1), arc = clamp(num(p.arc, 240), 10, 360);
      var st = num(p.start, 0.3), d = Math.max(num(p.duration, 1.6), 0.01), k = E(clamp((env.t - st) / d, 0, 1), p.easing || 'back');
      var f = Math.max(f0 * k, 0), sz = Math.max(num(p.size, 440), 1), th = clamp(num(p.thickness, 34), 0.5, sz / 2), fc = Math.min(f, 1);
      var lo = p.lowColor || '#22c55e', mi = p.midColor || '#f59e0b', hi = p.highColor || '#ef4444';
      var col = p.colorMode === 'single' ? lo : (fc < 0.5 ? mixHex(lo, mi, fc * 2) : mixHex(mi, hi, (fc - 0.5) * 2));
      var r = (sz - th) / 2, a0 = (-90 - arc / 2) * D2R, cap = p.round === false ? 'butt' : 'round';
      ramp(g, env, st, d);
      at(g, env, function (x) {
        x.lineWidth = th; x.lineCap = cap;
        x.beginPath(); x.arc(0, 0, r, a0, a0 + arc * D2R); x.strokeStyle = p.trackColor || '#2a2338'; x.stroke();
        if (f > 0.0005) { x.beginPath(); x.arc(0, 0, r, a0, a0 + arc * Math.min(f, 1.05) * D2R); x.strokeStyle = col; x.stroke(); }
        var tk = Math.round(num(p.ticks, 10));
        if (tk > 0) {
          var cnt = tk + (arc >= 359.9 ? 0 : 1), tw = Math.max(th * 0.08, 2), tl = Math.max(th * 0.4, 4), td = sz / 2 - th - tl / 2 - 10, j;
          x.save(); x.globalAlpha = 0.7; x.fillStyle = p.tickColor || '#c4b5fd';
          for (j = 0; j < cnt; j++) { x.save(); x.rotate((-arc / 2 + arc / tk * j) * D2R); x.fillRect(-tw / 2, -td - tl / 2, tw, tl); x.restore(); }
          x.restore();
        }
        if (p.needle !== false) {
          var R = sz / 2 - th * 0.5, b = Math.max(th * 0.28, 3), hb = Math.max(th * 0.9, 10);
          x.save(); x.rotate((-arc / 2 + arc * f) * D2R); x.fillStyle = p.needleColor || '#ffffff';
          x.beginPath(); x.moveTo(-b, 0); x.lineTo(0, -R); x.lineTo(b, 0); x.closePath(); x.fill();
          x.beginPath(); x.arc(0, 0, hb / 2, 0, TAU); x.fill(); x.restore();
        }
        if (p.label !== false) { label(x, fmt(mn + (mx - mn) * Math.min(f, 1), p.decimals, p.unit), 0, sz * (arc < 300 ? 0.24 : 0), num(p.labelSize, 90), k * 4); }
      }, [sz + 40, sz + 40]);
    }
  };

  function cutPath(pts, f) {
    var len = 0, seg = [], i;
    for (i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
    var left = len * clamp(f, 0, 1), out = [pts[0]];
    for (i = 1; i < pts.length && left > 0; i++) {
      var q = seg[i - 1] > 0 ? Math.min(left / seg[i - 1], 1) : 1;
      out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q]);
      left -= seg[i - 1];
    }
    return out;
  }
  P.steps = {
    hint: HINT_DATA,
    dur: function (p) { var a = clamp(Math.round(num(p.active, 3)), 0, 8); return clamp(num(p.start, 0.3) + num(p.stepTime, 0.6) * Math.max(a - 1, 0) + 2.4, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.steps, 5)), 2, 8), a = clamp(Math.round(num(p.active, 3)), 0, n), i;
      var len = Math.max(num(p.length, 900), 1), vt = p.orient === 'v', nd = Math.max(num(p.node, 56), 1), lt = Math.max(num(p.line, 6), 0.5);
      var st = num(p.start, 0.3), stt = Math.max(num(p.stepTime, 0.6), 0.01), u = (env.t - st) / stt;
      var stop = Math.max(a - 1, 0), uf = clamp(u, 0, stop), fl = Math.floor(uf), line = uf >= stop ? stop : fl + E(uf - fl, p.easing || 'inout');
      var pos = function (q) { var o = -len / 2 + len * q / (n - 1); return vt ? [0, o] : [o, 0]; };
      var done = p.doneColor || '#a855f7', todo = p.todoColor || '#3b3450', mk = p.markColor || '#ffffff', mark = p.mark || 'check';
      ramp(g, env, st, stt * stop + 0.5);
      at(g, env, function (x) {
        x.fillStyle = todo;
        if (vt) { x.fillRect(-lt / 2, -len / 2, lt, len); } else { x.fillRect(-len / 2, -lt / 2, len, lt); }
        var L = len * line / (n - 1);
        x.fillStyle = done;
        if (vt) { x.fillRect(-lt / 2, -len / 2, lt, L); } else { x.fillRect(-len / 2, -lt / 2, L, lt); }
        for (i = 0; i < n; i++) {
          var c = pos(i), dn = i < a ? E(clamp((u - i) / 0.35, 0, 1), 'back') : 0;
          x.save(); x.translate(c[0], c[1]);
          x.beginPath(); x.arc(0, 0, nd / 2, 0, TAU); x.fillStyle = todo; x.fill();
          if (p.pulse !== false && i === a && u >= stop) {
            var ph = (Math.max(u - stop, 0) * 0.9) % 1;
            x.globalAlpha = 1 - ph; x.beginPath(); x.arc(0, 0, nd * (1 + 0.7 * ph) / 2, 0, TAU); x.lineWidth = Math.max(lt * 0.6, 1); x.strokeStyle = done; x.stroke(); x.globalAlpha = 1;
          }
          if (dn > 0) { x.beginPath(); x.arc(0, 0, nd / 2 * Math.max(dn, 0), 0, TAU); x.fillStyle = done; x.fill(); }
          if (mark === 'dot' && dn > 0) { x.beginPath(); x.arc(0, 0, nd * 0.34 * dn / 2, 0, TAU); x.fillStyle = mk; x.fill(); }
          if (mark === 'check' && dn > 0) {
            var s = nd / 100, f = clamp((u - i - 0.15) / 0.35, 0, 1);
            if (f > 0.001) {
              var cp = cutPath([[-18 * s, 1 * s], [-5 * s, 14 * s], [19 * s, -12 * s]], f);
              x.beginPath(); x.moveTo(cp[0][0], cp[0][1]); for (var j = 1; j < cp.length; j++) { x.lineTo(cp[j][0], cp[j][1]); }
              x.lineWidth = Math.max(nd * 0.09, 1); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = mk; x.stroke();
            }
          }
          x.restore();
        }
      }, vt ? [nd * 2, len + nd * 2] : [len + nd * 2, nd * 2]);
    }
  };

  P.pictogram = {
    hint: HINT_DATA,
    dur: function (p) { return clamp(num(p.start, 0.3) + num(p.duration, 1.6) + 1.2, 1.5, 10); },
    draw: function (g, env) {
      var p = env.p, co = clamp(Math.round(num(p.columns, 10)), 1, 40), ro = clamp(Math.round(num(p.rows, 5)), 1, 30), tot = co * ro;
      var s = Math.max(num(p.size, 44), 0.5), sp = s + Math.max(num(p.spacing, 16), 0), rtl = p.direction === 'rtl', ic = p.icon || 'person';
      var st = num(p.start, 0.3), d = Math.max(num(p.duration, 1.6), 0.01), u = clamp((env.t - st) / d, 0, 1);
      var on = Math.round(tot * clamp(num(p.highlight, 64), 0, 100) / 100 * clamp(E(u, p.easing || 'inout'), 0, 1));
      var x0 = (rtl ? 1 : -1) * (co - 1) / 2 * sp, dx = rtl ? -sp : sp, y0 = -(ro - 1) / 2 * sp, i;
      ramp(g, env, st, d);
      at(g, env, function (x) {
        for (i = 0; i < tot; i++) {
          var cx = x0 + dx * (i % co), cy = y0 + sp * Math.floor(i / co);
          x.fillStyle = i < on ? (p.onColor || '#a855f7') : (p.offColor || '#3b3450');
          if (ic === 'dot') { x.beginPath(); x.arc(cx, cy, s / 2, 0, TAU); x.fill(); continue; }
          if (ic === 'square') { V.rr(x, cx - s / 2, cy - s / 2, s, s, s * 0.18); x.fill(); continue; }
          x.beginPath(); x.arc(cx, cy - s * 0.29, s * 0.21, 0, TAU); x.fill();
          V.rr(x, cx - s * 0.32, cy + s * 0.24 - s * 0.25, s * 0.64, s * 0.5, Math.min(s * 0.25, s * 0.25)); x.fill();
        }
      }, [co * sp + 40, ro * sp + 40]);
    }
  };

  // ================================================================ 3D
  // After Effects' default camera for a 1920 px comp, centred on the comp; world points in comp pixels
  function cam(env) { var dd = 2667 * env.k; return { dist: dd, zoom: dd }; }
  function proj(env, v) { return X.project(cam(env), [v[0] * env.k, v[1] * env.k, v[2] * env.k]); }
  // turned round X, then Y (degrees)
  function rotXY(v, rx, ry) {
    var cx = Math.cos(rx * D2R), sx = Math.sin(rx * D2R), cy = Math.cos(ry * D2R), sy = Math.sin(ry * D2R);
    var y1 = v[1] * cx - v[2] * sx, z1 = v[1] * sx + v[2] * cx;
    return [v[0] * cy + z1 * sy, y1, -v[0] * sy + z1 * cy];
  }
  var CUBE = [[[0, 0, -1], [1, 0, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]]];
  // a rounded square's outline in its own plane (half size h, corner radius r)
  function squareOutline(h, r) {
    var out = [], corners = [[h, h, 0], [-h, h, 90], [-h, -h, 180], [h, -h, 270]], i, j;
    r = clamp(r, 0, h);
    for (i = 0; i < 4; i++) {
      var c = corners[i], cx = c[0] - Math.sign(c[0]) * r, cy = c[1] - Math.sign(c[1]) * r;
      for (j = 0; j <= 4; j++) { var a = (c[2] + 90 * j / 4) * D2R; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    }
    return out;
  }
  P.cube3d = {
    hint: ['Six real 3D layers on a null: add an AE camera or lights and the cube reacts to them.', 'ست طبقات 3D حقيقية على Null: أضف كاميرا أو إضاءة في الأفتر والمكعب يتفاعل معها.'],
    dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, s = Math.max(num(p.size, 300), 0.1), sp = p.spin || 'tumble', v = num(p.speed, 30), st = num(p.start, 0.3), T = Math.max(env.t - st, 0);
      var rx = num(p.tiltX, -20) + (sp === 'tumble' ? v * T * 0.7 : (sp === 'wobble' ? 14 * Math.sin(T * v * Math.PI / 90) : 0));
      var ry = num(p.tiltY, 35) + ((sp === 'y' || sp === 'tumble') ? v * T : (sp === 'wobble' ? 22 * Math.sin(T * v * Math.PI / 140) : 0));
      var pk = p.popIn === false ? 1 : E(clamp((env.t - st) / Math.max(num(p.duration, 0.8), 0.01), 0, 1), p.easing || 'back');
      if (pk <= 0.001) { return; }
      var zz = clamp(H * 0.55 / Math.max(s * 1.5 * env.k, 1), 0.4, 3); zz = Math.abs(zz - 1) < 0.15 ? 1 : Math.round(zz * 4) / 4;
      var sc = s * pk * zz, outline = squareOutline(sc / 2, sc * clamp(num(p.roundness, 6), 0, 50) / 100);
      var ll = Math.sqrt(0.36 * 0.36 + 0.6 * 0.6 + 0.71 * 0.71), base = rgb(p.color || '#7c3aed'), sh = clamp(num(p.shading, 55), 0, 100) / 100;
      var faces = CUBE.map(function (f) {
        var nW = rotXY(f[0], rx, ry), u = rotXY(f[1], rx, ry), w = rotXY(f[2], rx, ry);
        var ctr = [nW[0] * sc / 2, nW[1] * sc / 2, nW[2] * sc / 2];
        var pts = outline.map(function (q) { return proj(env, [ctr[0] + u[0] * q[0] + w[0] * q[1], ctr[1] + u[1] * q[0] + w[1] * q[1], ctr[2] + u[2] * q[0] + w[2] * q[1]]); });
        var b = (nW[0] * -0.36 + nW[1] * -0.6 + nW[2] * -0.71) / ll, lit = 0.3 + 0.7 * Math.max(b, 0), kk = 1 - sh * (1 - lit);
        return { z: ctr[2], pts: pts, col: V.css([base[0] * kk, base[1] * kk, base[2] * kk]) };
      });
      faces.sort(function (a, b) { return b.z - a.z; });
      var op = clamp(num(p.opacity, 100), 0, 100) / 100, ew = Math.max(num(p.edge, 3), 0);
      faces.forEach(function (f) {
        if (f.pts.some(function (q) { return !q; })) { return; }
        g.beginPath(); g.moveTo(f.pts[0][0], f.pts[0][1] - 8);
        for (var i = 1; i < f.pts.length; i++) { g.lineTo(f.pts[i][0], f.pts[i][1] - 8); }
        g.closePath();
        if (op > 0) { g.globalAlpha = op; g.fillStyle = f.col; g.fill(); g.globalAlpha = 1; }
        if (ew > 0) { g.lineWidth = ew * env.k * zz * f.pts[0][2]; g.lineJoin = 'round'; g.strokeStyle = p.edgeColor || '#f0abfc'; g.stroke(); }
      });
      if (zz !== 1) { X.tag(g, '×' + zz, W - 52, 12); }
    }
  };

  P.pointCloud = {
    hint: ['One flat layer that draws its own perspective, so it needs no camera.', 'طبقة وحدة مسطحة ترسم المنظور بنفسها، فما تحتاج كاميرا.'],
    dur: function () { return 6; },
    draw: function (g, env) {
      var p = env.p, n = clamp(Math.round(num(p.points, 60)), 4, 80), fm = p.form || 'sphere', T = Math.max(env.t, 0), i;
      var ay = num(p.spin, 25) * T * D2R, ax = num(p.tilt, 20) * D2R, R = Math.max(num(p.size, 380), 1) / 2, pr = clamp(num(p.perspective, 50), 0, 100) / 100;
      var dfade = clamp(num(p.depthFade, 60), 0, 100) / 100, ds = Math.max(num(p.dotSize, 10), 0.1), st = num(p.start, 0.3), pd = Math.max(num(p.duration, 1), 0.01);
      var nc = p.nearColor || '#f0abfc', fc = p.farColor || '#6d28d9';
      at(g, env, function (x) {
        for (i = n - 1; i >= 0; i--) {
          var X0 = 0, Y0 = 0, Z0 = 0;
          if (fm === 'sphere') { Y0 = 1 - 2 * (i + 0.5) / n; var r = Math.sqrt(Math.max(1 - Y0 * Y0, 0)), ph = i * 2.399963; X0 = Math.cos(ph) * r; Z0 = Math.sin(ph) * r; }
          else if (fm === 'helix') { var uu = i / Math.max(n - 1, 1), a = uu * 4 * Math.PI + (i % 2) * Math.PI; X0 = Math.cos(a) * 0.45; Z0 = Math.sin(a) * 0.45; Y0 = uu * 2 - 1; }
          else if (fm === 'torus') { var m = 8, nr = Math.ceil(n / m), tu = TAU * Math.floor(i / m) / nr + (i % m) * 0.13, tv = TAU * (i % m) / m; X0 = (0.7 + 0.3 * Math.cos(tv)) * Math.cos(tu); Y0 = 0.3 * Math.sin(tv); Z0 = (0.7 + 0.3 * Math.cos(tv)) * Math.sin(tu); }
          else if (fm === 'wave') { var gg = Math.ceil(Math.sqrt(n)); X0 = (i % gg) / Math.max(gg - 1, 1) * 2 - 1; Z0 = Math.floor(i / gg) / Math.max(gg - 1, 1) * 2 - 1; Y0 = 0.22 * Math.sin(3.2 * X0 + 1.6 * Z0 - T * 2.2); }
          else { var a2 = TAU * i / n; X0 = Math.cos(a2); Z0 = Math.sin(a2); }
          var x1 = X0 * Math.cos(ay) + Z0 * Math.sin(ay), z1 = -X0 * Math.sin(ay) + Z0 * Math.cos(ay);
          var y2 = Y0 * Math.cos(ax) - z1 * Math.sin(ax), z2 = Y0 * Math.sin(ax) + z1 * Math.cos(ax);
          var sc = 1 / Math.max(1 + pr * 0.6 * z2, 0.1), near = clamp((1 - z2) / 2, 0, 1);
          var pop = p.popIn === false ? 1 : E(clamp((T - st - i / n * pd * 0.5) / (pd * 0.5), 0, 1), 'back');
          if (pop <= 0.001) { continue; }
          x.globalAlpha = 1 - dfade * (1 - near);
          x.fillStyle = mixHex(fc, nc, near);
          x.beginPath(); x.arc(x1 * R * sc, y2 * R * sc, ds / 2 * sc * pop, 0, TAU); x.fill();
        }
        x.globalAlpha = 1;
      }, [R * 2.4, R * 2.4]);
    }
  };

  // a sample card standing on the stage floor, its shadow thrown by the key light; the comp's black behind
  P.stage3d = {
    hint: ['Seen from a raised camera. Select layers first: they turn 3D, stand on the floor and cast shadows (Classic 3D or Advanced 3D).', 'المعاينة من كاميرا مرفوعة. حدد الطبقات أولاً: تتحول 3D وتوقف على الأرضية وترمي ظلها (مع Classic 3D أو Advanced 3D).'],
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, CH = env.compH || 1080, fy = CH * 0.28 + num(p.floorOffset, 0), fs = Math.max(num(p.floorSize, 4000), 100) / 2, i;
      var fade = clamp(num(p.floorFade, 60), 0, 100) / 100, a = num(p.angle, -55) * D2R, Dl = Math.max(num(p.distance, 800), 0), Hl = Math.max(num(p.height, 1000), 0);
      var Lp = [Math.sin(a) * Dl, CH * 0.28 - Hl, -Math.cos(a) * Dl], inten = clamp(num(p.intensity, 110), 0, 400) / 100, amb = clamp(num(p.ambient, 35), 0, 200) / 100;
      var lc = rgb(p.lightColor || '#fff1e6'), ac = rgb(p.ambientColor || '#b4a7ff'), fc = rgb(p.floorColor || '#1b1230');
      // the floor as the lights see it: ambient plus the key light from above
      var lit = function (k) { return [0, 1, 2].map(function (c) { return clamp(fc[c] * (amb * ac[c] / 255 + inten * k * lc[c] / 255), 0, 255); }); };
      var C = { dist: 2667 * env.k, zoom: 2667 * env.k * 0.8, tx: 0, ty: (fy - 200) * env.k, tz: 0, rx: -24, ry: 12 };
      var proj = function (env, v) { return X.project(C, [v[0] * env.k, v[1] * env.k, v[2] * env.k]); };
      g.save(); g.fillStyle = '#06030b'; g.fillRect(0, 0, W, H);
      g.translate(0, -22);
      var oval = [];
      for (i = 0; i < 72; i++) { var q = TAU * i / 72; oval.push(proj(env, [Math.cos(q) * fs, fy, Math.sin(q) * fs])); }
      var floorPath = function () {
        g.beginPath(); var on = false;
        oval.forEach(function (o) { if (!o) { return; } if (!on) { g.moveTo(o[0], o[1]); on = true; } else { g.lineTo(o[0], o[1]); } });
        g.closePath();
      };
      var cosUnder = Hl / Math.max(Math.sqrt(Hl * Hl + Dl * Dl), 1);
      g.save(); g.filter = 'blur(' + (1 + fade * 18) + 'px)'; floorPath(); g.fillStyle = V.css(lit(cosUnder * 0.6)); g.fill(); g.restore();
      // the key light's pool on the floor, under it
      var under = proj(env, [Lp[0], fy, Lp[2]]), ctr = proj(env, [0, fy, 0]);
      var pool = under || ctr;
      if (pool) {
        g.save(); floorPath(); g.clip();
        var rgr = g.createRadialGradient(pool[0], pool[1], 0, pool[0], pool[1], W * 0.55);
        rgr.addColorStop(0, V.css(lit(1.2), 0.9)); rgr.addColorStop(1, V.css(lit(0.4), 0));
        g.fillStyle = rgr; g.fillRect(0, -40, W, H + 80);
        if (fade > 0 && ctr) {
          // the edge fade: the floor thins out towards its rim
          var eg = g.createRadialGradient(ctr[0], ctr[1], W * 0.25 * (1 - fade), ctr[0], ctr[1], W * 0.9);
          eg.addColorStop(0, 'rgba(6,3,11,0)'); eg.addColorStop(1, 'rgba(6,3,11,' + (0.9 * fade) + ')');
          g.fillStyle = eg; g.fillRect(0, -40, W, H + 80);
        }
        g.restore();
      }
      // the card (520 x 320 comp px) at the stage centre; its shadow: each top corner pushed down the light's ray to the floor
      var cw = 520, chh = 320, corners = [[-cw / 2, fy, 0], [cw / 2, fy, 0], [cw / 2, fy - chh, 0], [-cw / 2, fy - chh, 0]];
      var shadow = corners.map(function (c) {
        if (c[1] >= fy) { return proj(env, c); }
        var t = clamp((fy - Lp[1]) / Math.max(c[1] - Lp[1], 0.001), 0, 8);
        return proj(env, [Lp[0] + (c[0] - Lp[0]) * t, fy, Lp[2] + (c[2] - Lp[2]) * t]);
      });
      if (Lp[1] < fy - chh && shadow.every(function (s) { return !!s; })) {
        g.save(); g.filter = 'blur(' + (0.5 + num(p.softness, 60) * 0.06) + 'px)';
        g.beginPath(); g.moveTo(shadow[0][0], shadow[0][1]); for (i = 1; i < 4; i++) { g.lineTo(shadow[i][0], shadow[i][1]); } g.closePath();
        g.fillStyle = 'rgba(0,0,0,' + clamp(num(p.shadow, 60), 0, 100) / 100 * 0.9 + ')'; g.fill(); g.restore();
      }
      var tl = proj(env, corners[3]), br = proj(env, corners[1]);
      if (tl && br) {
        V.card(g, tl[0], tl[1], br[0] - tl[0], br[1] - tl[1], { kind: 'hero', title: env.text, px: env.px });
        g.save(); g.globalCompositeOperation = 'soft-light';
        g.fillStyle = V.css(lc, clamp(0.25 * inten, 0, 0.6)); g.fillRect(tl[0], tl[1], br[0] - tl[0], br[1] - tl[1]);
        g.fillStyle = V.css(ac, clamp(amb / 2, 0, 0.6)); g.fillRect(tl[0], tl[1], br[0] - tl[0], br[1] - tl[1]);
        g.restore();
      }
      // the light itself, when it is in view
      var lp = proj(env, Lp);
      if (lp) {
        // off the frame it sits on the edge, pointing the way it is
        var lx = clamp(lp[0], 14, W - 14), ly = clamp(lp[1], 36, H - 14);
        g.fillStyle = V.css(lc); g.shadowColor = V.css(lc); g.shadowBlur = 16;
        g.beginPath(); g.arc(lx, ly, (lx === lp[0] && ly === lp[1]) ? 6 : 4, 0, TAU); g.fill();
      }
      g.restore();
    }
  };

  P.perspectiveGrid = {
    hint: ['A true 3D layer laid flat: move an AE camera and the grid follows in perspective.', 'طبقة 3D حقيقية ممددة: حرك كاميرا الأفتر والشبكة تتبعها بالمنظور.'],
    dur: function () { return 4; },
    draw: function (g, env) {
      var p = env.p, ex = Math.max(num(p.extent, 7000), 1), sp = Math.max(num(p.spacing, 140), 1), lw = Math.max(num(p.lineWidth, 4), 0.1);
      var fy = num(p.floorHeight, 260), n = Math.min(Math.ceil(ex / sp) + 1, 400), z0 = -1800, ff = clamp(num(p.farFade, 90), 0, 100) / 100, i;
      var off = (Math.max(env.t, 0) * num(p.speed, 260)) % sp; if (off < 0) { off += sp; }
      var col = p.color || '#e879f9', gl = clamp(num(p.glow, 45), 0, 100) / 100;
      g.save(); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 4 + 18 * gl;
      var quad = function (a, b, c, d) {
        if (!a || !b || !c || !d) { return; }
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
      };
      for (i = n - 1; i >= 0; i--) {
        var z = z0 - off + i * sp;
        if (z < z0 - sp || z > z0 + ex) { continue; }
        g.globalAlpha = 1 - ff * (n > 1 ? i / (n - 1) : 0);
        quad(proj(env, [-ex / 2, fy, z - lw / 2]), proj(env, [ex / 2, fy, z - lw / 2]), proj(env, [ex / 2, fy, z + lw / 2]), proj(env, [-ex / 2, fy, z + lw / 2]));
      }
      for (i = 0; i < n; i++) {
        var x = -ex / 2 + i * sp, steps = 12, j;
        for (j = 0; j < steps; j++) {
          var za = z0 + ex * j / steps, zb = z0 + ex * (j + 1) / steps;
          g.globalAlpha = 1 - ff * (j + 0.5) / steps;
          quad(proj(env, [x - lw / 2, fy, za]), proj(env, [x + lw / 2, fy, za]), proj(env, [x + lw / 2, fy, zb]), proj(env, [x - lw / 2, fy, zb]));
        }
      }
      g.restore();
      // where the comp's horizon sits
      var hz = proj(env, [0, fy, z0 + ex]);
      if (hz) { g.save(); g.globalAlpha = 0.25; g.fillStyle = V.vgrad(g, 0, hz[1] - 30, 0, hz[1], 'rgba(0,0,0,0)', V.rgba(col, 0.5)); g.fillRect(0, hz[1] - 30, W, 30); g.restore(); }
    }
  };
})();
