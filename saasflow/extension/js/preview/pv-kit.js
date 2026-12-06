/* SaaSFlow preview kit - pieces the 2.0 previews share: a sample comp frame, the rigs' noise and envelope
 * curves (the same math the host's expressions use), glow passes, tinting and a tiny 3D projector. */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var V = SF.pv, K = SF.pvk, W = V.W, H = V.H;
  var clamp = V.clamp, num = V.num, TAU = Math.PI * 2;

  // fractal noise in about -1..1, like sfN in the host (seed s, roughness r 0..1)
  function fnoise(x, s, r) {
    var a = V.noise(x + s * 13.37, s * 0.71) * 1.6, b = V.noise(x * 2.31 + s * 7.11 + 31.7, s * 1.3) * 0.8, c = V.noise(x * 5.17 + s * 3.3 + 71.3, s * 2.1) * 0.4;
    return clamp((a + r * (b + c)) / (1 + r * 0.75), -1.2, 1.2);
  }
  // envelope over u in 0..1, like sfEnv: constant, swell (peak in the middle), rampUp, rampDown, impact
  function envl(u, m, k) {
    if (u < 0 || u > 1) { return 0; }
    if (m === 'swell') { return Math.pow(Math.sin(Math.PI * u), 1.35); }
    if (m === 'rampUp') { return u * u * (3 - 2 * u); }
    if (m === 'rampDown') { var w = 1 - u; return w * w * (3 - 2 * w); }
    if (m === 'impact') { return Math.exp(-(k || 1) * u * 6); }
    return 1;
  }

  // the sample comp: a dashboard on the stage background (kind 'neon' adds bright lines and a light title)
  function scene(x, env, o) {
    o = o || {};
    env.backdrop(x, false);
    var D = V.dashLayout(W * 0.12, H * 0.13, W * 0.76, H * 0.74);
    V.dash(x, D, { px: env.px });
    if (o.kind === 'neon') {
      x.save();
      x.lineCap = 'round';
      [['#f0abfc', 0.22], ['#67e8f9', 0.68]].forEach(function (s, i) {
        x.strokeStyle = s[0]; x.lineWidth = 3;
        x.beginPath();
        for (var k = 0; k <= 40; k++) { var xx = W * 0.16 + k * W * 0.017, yy = H * (0.78 - i * 0.05) - 22 * Math.sin(k * 0.33 + i * 1.7); if (k) { x.lineTo(xx, yy); } else { x.moveTo(xx, yy); } }
        x.stroke();
        x.beginPath(); x.arc(W * (0.3 + s[1] * 0.6), H * 0.3, 5, 0, TAU); x.fillStyle = '#fff'; x.fill();
      });
      x.restore();
    }
    return D;
  }
  // the scene drawn once on an offscreen layer (to move, blur or mirror it as one picture)
  function sceneLayer(env, o) { var L = env.layer(); scene(L, env, o); return L; }

  // a flat copy of layer src in one color (keeps its alpha)
  function tinted(env, src, color) {
    var L = env.layer();
    env.blit(L, src);
    L.save(); L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = color; L.fillRect(0, 0, L.canvas.width, L.canvas.height); L.restore();
    return L;
  }
  // glow of layer src onto g: blurred copies added on top (radius in stage px), a = strength 0..n
  function glowOnto(g, env, src, radius, a, o) {
    o = o || {};
    if (a <= 0.003 || radius <= 0.05) { return; }
    var n = a > 1 ? Math.ceil(a) : 1, per = a / n;
    var sx = o.dims === 'h' ? 1 : (o.dims === 'v' ? 0.04 : 1), sy = o.dims === 'v' ? 1 : (o.dims === 'h' ? 0.04 : 1);
    for (var i = 0; i < n; i++) {
      if (sx === 1 && sy === 1) { env.blit(g, src, { a: per, blur: radius, op: o.op || 'lighter' }); continue; }
      // one-direction glow: squash, blur, stretch back
      var M = env.layer(), cw = M.canvas.width, ch = M.canvas.height;
      M.save(); M.setTransform(1, 0, 0, 1, 0, 0);
      M.filter = 'blur(' + (radius * env.px).toFixed(2) + 'px)';
      M.translate(cw / 2, ch / 2); M.scale(sx, sy); M.translate(-cw / 2, -ch / 2);
      M.drawImage(src.canvas, 0, 0);
      M.restore();
      var Q = env.layer();
      Q.save(); Q.setTransform(1, 0, 0, 1, 0, 0);
      Q.translate(cw / 2, ch / 2); Q.scale(1 / sx, 1 / sy); Q.translate(-cw / 2, -ch / 2);
      Q.drawImage(M.canvas, 0, 0);
      Q.restore();
      env.blit(g, Q, { a: per, op: o.op || 'lighter' });
    }
  }
  // the selected target (text or card) on its own layer
  function targetLayer(env, o) {
    var L = env.layer(), T = K.target(L, env, o);
    K.drawTarget(L, env, T, o && o.color);
    return { L: L, T: T };
  }

  // ---------------------------------------------------------------- 3D
  // camera at cam = {x, y, z (distance in front), ry, rx, rz (degrees), zoom}; world points in comp-like units
  // (stage centre = 0, 0); returns [sx, sy, scale] or null behind the camera
  function project(cam, p) {
    var x = p[0] - (cam.tx || 0), y = p[1] - (cam.ty || 0), z = p[2] - (cam.tz || 0);
    var ry = (cam.ry || 0) * Math.PI / 180, rx = (cam.rx || 0) * Math.PI / 180, rz = (cam.rz || 0) * Math.PI / 180;
    // rotate the world the other way round the rig's pivot
    var c = Math.cos(-ry), s = Math.sin(-ry), x1 = c * x + s * z, z1 = -s * x + c * z;
    c = Math.cos(-rx); s = Math.sin(-rx);
    var y1 = c * y - s * z1, z2 = s * y + c * z1;
    c = Math.cos(-rz); s = Math.sin(-rz);
    var x2 = c * x1 - s * y1, y2 = s * x1 + c * y1;
    var d = cam.dist + z2;
    if (d <= 5) { return null; }
    var k = cam.zoom / d;
    return [W / 2 + x2 * k, H / 2 + y2 * k, k];
  }
  // a flat card in 3D (centre c, size w x h, turned ry degrees) drawn by fn(x, w, h) in its own plane
  function card3d(g, cam, c, w, h, ry, fn) {
    var a = (ry || 0) * Math.PI / 180, ux = Math.cos(a), uz = -Math.sin(a);
    var p0 = project(cam, [c[0] - ux * w / 2, c[1] - h / 2, c[2] - uz * w / 2]);
    var p1 = project(cam, [c[0] + ux * w / 2, c[1] - h / 2, c[2] + uz * w / 2]);
    var p2 = project(cam, [c[0] - ux * w / 2, c[1] + h / 2, c[2] - uz * w / 2]);
    if (!p0 || !p1 || !p2) { return; }
    g.save();
    g.transform((p1[0] - p0[0]) / w, (p1[1] - p0[1]) / w, (p2[0] - p0[0]) / h, (p2[1] - p0[1]) / h, p0[0], p0[1]);
    fn(g, w, h);
    g.restore();
  }
  // a small 3D set: a floor grid and five cards at different depths, seen through cam
  function set3d(g, env, cam) {
    env.backdrop(g, false);
    g.save();
    g.strokeStyle = 'rgba(196,181,253,.16)'; g.lineWidth = 1;
    for (var i = -8; i <= 8; i++) {
      var a = project(cam, [i * 260, 520, -900]), b = project(cam, [i * 260, 520, 2600]);
      if (a && b) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      var c = project(cam, [-2100, 520, i * 220 + 850]), d = project(cam, [2100, 520, i * 220 + 850]);
      if (c && d) { g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.stroke(); }
    }
    g.restore();
    var cards = [[-900, -120, 1500, 'kpi'], [900, -60, 1200, 'list'], [-420, 120, 500, 'chart'], [520, -260, 260, 'kpi'], [0, 0, -300, 'hero']];
    cards.sort(function (p, q) {
      var A = project(cam, [p[0], p[1], p[2]]), B = project(cam, [q[0], q[1], q[2]]);
      return (A ? A[2] : 0) - (B ? B[2] : 0);
    });
    cards.forEach(function (cd, i) {
      card3d(g, cam, [cd[0], cd[1], cd[2]], cd[3] === 'hero' ? 820 : 640, cd[3] === 'hero' ? 470 : 390, 0, function (x, w, h) {
        V.card(x, -0, 0, w, h, { kind: cd[3], title: env.text, px: env.px, shadow: false, seed: i });
      });
    });
  }

  // little caption pill in a corner of the stage
  function tag(g, text, x, y) {
    g.save();
    g.font = '600 10px ' + V.FONT_EN; g.direction = 'ltr';
    var w = g.measureText(text).width + 14;
    V.rr(g, x, y, w, 18, 9); g.fillStyle = 'rgba(10,6,24,.62)'; g.fill();
    g.fillStyle = 'rgba(237,233,254,.9)'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, x + 7, y + 9.5);
    g.restore();
  }

  SF.pvkit = { fnoise: fnoise, envl: envl, scene: scene, sceneLayer: sceneLayer, tinted: tinted, glowOnto: glowOnto, targetLayer: targetLayer,
    project: project, card3d: card3d, set3d: set3d, tag: tag, TAU: TAU, num: num, clamp: clamp };
})();
