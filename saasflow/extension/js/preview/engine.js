/* SaaSFlow preview - the live preview stage.
 * Previews draw on a virtual 640 x 360 stage (a 16:9 comp scaled down); the engine maps it onto a sharp,
 * DPR-aware canvas, runs the animation loop, and handles the transport, the pointer (Hover) and
 * draggable points (Carousel pins, Cursor start, Zoom focus). Shared math matches the expressions the
 * host script writes into After Effects, so the preview moves the way the comp will. */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var W = 640, H = 360;

  // ------------------------------------------------------------------ math (same as the AE expressions)
  var EASE_IDX = { smooth: 1, expo: 2, back: 3, elastic: 4, linear: 5, inout: 6 };
  function E(p, m) {
    if (typeof m !== 'number') { m = EASE_IDX[m] || 1; }
    if (p <= 0) { return 0; }
    if (p >= 1) { return 1; }
    if (m === 2) { return (1 - Math.pow(2, -10 * p)) / 0.9990234375; }
    if (m === 3) { var c1 = 1.70158; return 1 + (c1 + 1) * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }
    if (m === 4) { return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (2 * Math.PI / 3)) + 1; }
    if (m === 5) { return p; }
    if (m === 6) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
    return 1 - Math.pow(1 - p, 3);
  }
  function Ei(p, m) { return 1 - E(1 - p, m); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  // deterministic pseudo-random number in [0, 1) for an integer seed
  function rnd(seed) { var x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  // smooth gradient noise in [-1, 1], like AE's noise()
  function grad(i, j, x, y) { var a = rnd(i * 157 + j * 311) * Math.PI * 2; return Math.cos(a) * x + Math.sin(a) * y; }
  function noise(x, y) {
    y = y || 0;
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    var a = grad(i, j, fx, fy), b = grad(i + 1, j, fx - 1, fy), c = grad(i, j + 1, fx, fy - 1), d = grad(i + 1, j + 1, fx - 1, fy - 1);
    return clamp(mix(mix(a, b, u), mix(c, d, u), v) * 1.45, -1, 1);
  }
  // cubic-bezier(x1, y1, x2, y2) timing function
  function bezier(x1, y1, x2, y2) {
    function bx(s) { return 3 * x1 * s * (1 - s) * (1 - s) + 3 * x2 * s * s * (1 - s) + s * s * s; }
    function by(s) { return 3 * y1 * s * (1 - s) * (1 - s) + 3 * y2 * s * s * (1 - s) + s * s * s; }
    return function (x) {
      if (x <= 0) { return 0; }
      if (x >= 1) { return 1; }
      var lo = 0, hi = 1, s = x;
      for (var i = 0; i < 28; i++) { var v = bx(s); if (Math.abs(v - x) < 1e-5) { break; } if (v < x) { lo = s; } else { hi = s; } s = (lo + hi) / 2; }
      return by(s);
    };
  }

  // ------------------------------------------------------------------ colour
  function hex2rgb(h) {
    h = String(h || '#000').replace('#', '');
    if (h.length === 3) { h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); }
    var n = parseInt(h, 16);
    if (isNaN(n)) { n = 0; }
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { var c = hex2rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : clamp(a, 0, 1)) + ')'; }
  function mixRGB(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
  function css(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a === undefined ? 1 : a) + ')'; }

  // ------------------------------------------------------------------ drawing helpers
  var C = {
    panel: '#161029', panel2: '#1f1738', panel3: '#2a2046', line: 'rgba(167,139,250,.24)',
    text: '#f1ecff', muted: 'rgba(220,210,255,.56)', faint: 'rgba(220,210,255,.26)',
    v: '#8b5cf6', v2: '#c4b5fd', v3: '#6d28d9', pink: '#f0abfc', green: '#34d399', blue: '#7dd3fc', amber: '#fbbf24', red: '#fb7185'
  };
  var FONT_AR = '"SF Plex Arabic", "SF Inter", Tahoma, sans-serif';
  var FONT_EN = '"SF Inter", "SF Plex Arabic", "Segoe UI", sans-serif';
  function isRTL(s) { return SF.arabic ? SF.arabic.isRTL(s) : false; }
  // the text tools in Premiere Pro draw the text you type, at your size, place, colour and font, on a clear frame:
  // RO = { k: size against the preview's own, px: the text size itself (stage units, before k), dx, dy: from the middle (stage
  // units), maxW, maxH, color, family, weight, frame: [x, y, w, h] the sequence's frame on the stage (drawn as a guide),
  // clean: no stage decoration (plates, cards, progress bars), cut: a clip's timing (no lead in or tail: the move in
  // starts on its first frame and the move out ends on its last), len: the clip's length in seconds (0: the move's own) };
  // RO0 draws the previews as they are
  var RO0 = { k: 1, px: 0, dx: 0, dy: 0, maxW: 0, maxH: 0, color: '', family: '', weight: 0, clean: false, cut: false, len: 0, frame: null, sig: '' }, RO = RO0;
  function setRO(o) {
    if (!o) { RO = RO0; return; }
    RO = { k: num(o.k, 1) || 1, px: Math.max(num(o.px, 0), 0), dx: num(o.dx, 0), dy: num(o.dy, 0), maxW: num(o.maxW, 0), maxH: num(o.maxH, 0), color: String(o.color || ''),
      family: String(o.family || '').replace(/["\\;{}]/g, '').trim(), weight: num(o.weight, 0), clean: !!o.clean, cut: !!o.cut, len: Math.max(num(o.len, 0), 0),
      frame: o.frame && o.frame.length === 4 ? o.frame : null };
    RO.sig = [RO.k, RO.px, RO.dx, RO.dy, RO.maxW, RO.maxH, RO.color, RO.family, RO.weight, RO.clean].join(',');
  }
  function ro() { return RO; }
  // a preview's text size b (stage units), or the size asked for
  function fsz(b) { return RO.px > 0 ? RO.px : b * RO.k; }
  function ink(c) { return RO.color || c || '#ffffff'; }
  function font(size, weight, text) { return (RO.weight || weight || 600) + ' ' + size + 'px ' + (RO.family ? '"' + RO.family + '", ' : '') + (isRTL(text) ? FONT_AR : FONT_EN); }

  function rr(g, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function line(g, x, y, w, h, color) { rr(g, x, y, w, h, h / 2); g.fillStyle = color; g.fill(); }
  function vgrad(g, x0, y0, x1, y1, a, b) { var gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; }

  // card mocks: kind = kpi | chart | list | hero | profile | form | tile | bar | plain
  function card(g, x, y, w, h, o) {
    o = o || {};
    var acc = o.accent || C.v, r = o.r === undefined ? Math.min(12, h * 0.16) : o.r;
    g.save();
    if (o.shadow !== false) { g.shadowColor = 'rgba(4,1,14,.5)'; g.shadowBlur = 16 * (o.px || 2); g.shadowOffsetY = 5 * (o.px || 2); }
    rr(g, x, y, w, h, r);
    g.fillStyle = o.fill || vgrad(g, x, y, x, y + h, C.panel2, C.panel);
    g.fill();
    g.shadowColor = 'transparent';
    g.lineWidth = 1;
    g.strokeStyle = o.stroke || C.line;
    g.stroke();
    g.clip();
    var p = Math.max(6, Math.min(14, w * 0.08, h * 0.12)), k;
    var kind = o.kind || 'plain';
    if (kind === 'kpi') {
      line(g, x + p, y + p, w * 0.34, Math.max(3, h * 0.07), C.faint);
      g.font = font(Math.max(9, Math.min(h * 0.27, w * 0.17)), 700);
      g.fillStyle = C.text; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = 'ltr';
      g.fillText(o.value || '12,480', x + p, y + p + h * 0.42);
      var pw = Math.max(18, w * 0.2), ph = Math.max(7, h * 0.13);
      rr(g, x + w - p - pw, y + p - 1, pw, ph, ph / 2); g.fillStyle = rgba(o.deltaColor || C.green, 0.18); g.fill();
      line(g, x + w - p - pw * 0.78, y + p - 1 + ph * 0.38, pw * 0.56, ph * 0.26, o.deltaColor || C.green);
      g.beginPath();
      var sy = y + h - p, sh = h * 0.24;
      for (k = 0; k <= 12; k++) {
        var sx = x + p + (w - 2 * p) * k / 12, vy = sy - sh * (0.35 + 0.3 * Math.sin(k * 0.9 + (o.seed || 0)) + 0.3 * (k / 12));
        if (k) { g.lineTo(sx, vy); } else { g.moveTo(sx, vy); }
      }
      g.strokeStyle = acc; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
      g.lineTo(x + w - p, sy); g.lineTo(x + p, sy); g.closePath();
      g.fillStyle = vgrad(g, 0, sy - sh, 0, sy, rgba(acc, 0.3), rgba(acc, 0)); g.fill();
    } else if (kind === 'chart') {
      line(g, x + p, y + p, w * 0.28, Math.max(3, h * 0.045), C.faint);
      line(g, x + p, y + p + h * 0.075, w * 0.16, Math.max(3, h * 0.04), C.muted);
      var n = 9, bw = (w - 2 * p) / n, base = y + h - p;
      for (k = 0; k < n; k++) {
        var bh = (h - 3.4 * p) * (0.3 + 0.62 * (0.5 + 0.5 * Math.sin(k * 1.3 + 0.6 + (o.seed || 0))));
        rr(g, x + p + k * bw + bw * 0.2, base - bh, bw * 0.6, bh, Math.min(4, bw * 0.25));
        g.fillStyle = vgrad(g, 0, base - bh, 0, base, k === 6 ? C.pink : acc, rgba(k === 6 ? C.pink : acc, 0.25));
        g.fill();
      }
    } else if (kind === 'list') {
      line(g, x + p, y + p, w * 0.3, Math.max(3, h * 0.045), C.faint);
      var rows = 3, rh = (h - 2.6 * p) / rows;
      for (k = 0; k < rows; k++) {
        var ry = y + 2 * p + k * rh, cr = Math.min(rh * 0.28, 9);
        g.beginPath(); g.arc(x + p + cr, ry + rh / 2, cr, 0, Math.PI * 2);
        g.fillStyle = [C.v, C.pink, C.blue][k]; g.fill();
        line(g, x + p + cr * 2 + 7, ry + rh / 2 - cr * 0.6, w * 0.36, Math.max(3, cr * 0.42), C.muted);
        line(g, x + p + cr * 2 + 7, ry + rh / 2 + cr * 0.25, w * 0.22, Math.max(3, cr * 0.36), C.faint);
        line(g, x + w - p - w * 0.16, ry + rh / 2 - 3, w * 0.16, 6, rgba([C.green, C.amber, C.green][k], 0.6));
      }
    } else if (kind === 'hero') {
      var bh2 = h * 0.34;
      g.fillStyle = vgrad(g, x, y, x + w, y + bh2, '#4c1d95', '#a78bfa');
      g.fillRect(x, y, w, bh2);
      g.globalAlpha = 0.28;
      for (k = 0; k < 4; k++) { g.beginPath(); g.arc(x + w * (0.2 + 0.25 * k), y + bh2 * (k % 2 ? 0.2 : 0.9), bh2 * 0.5, 0, Math.PI * 2); g.fillStyle = k % 2 ? '#f0abfc' : '#fff'; g.fill(); }
      g.globalAlpha = 1;
      var ic = Math.min(w, h) * 0.17, rtl = isRTL(o.title);
      var ix = rtl ? x + w - p - ic : x + p;
      rr(g, ix, y + bh2 - ic / 2, ic, ic, ic * 0.28); g.fillStyle = '#fff'; g.fill();
      rr(g, ix + ic * 0.25, y + bh2 - ic * 0.25, ic * 0.5, ic * 0.5, ic * 0.12); g.fillStyle = C.v; g.fill();
      var title = String(o.title || 'SaaSFlow').split(/\r\n|\r|\n|\u0003/)[0];
      if (title.length > 26) { title = title.substr(0, 25) + '…'; }
      var fs = Math.max(9, h * 0.11);
      g.font = font(fs, 700, title); g.fillStyle = C.text; g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; g.textBaseline = 'alphabetic';
      var tw = g.measureText(title).width;
      if (tw > w - 2 * p) { fs = fs * (w - 2 * p) / tw; g.font = font(fs, 700, title); }
      g.fillText(title, rtl ? x + w - p : x + p, y + bh2 + ic * 0.5 + p * 0.6 + fs);
      var ly = y + bh2 + ic * 0.5 + p * 0.6 + fs + p * 0.8;
      line(g, rtl ? x + w - p - w * 0.7 : x + p, ly, w * 0.7, Math.max(3, h * 0.035), C.muted);
      line(g, rtl ? x + w - p - w * 0.5 : x + p, ly + h * 0.07, w * 0.5, Math.max(3, h * 0.035), C.faint);
      var bw2 = w * 0.3, bh3 = Math.max(10, h * 0.12);
      rr(g, rtl ? x + p : x + w - p - bw2, y + h - p - bh3, bw2, bh3, bh3 / 2); g.fillStyle = vgrad(g, x, 0, x + w, 0, '#7c3aed', '#c084fc'); g.fill();
    } else if (kind === 'profile') {
      var ar = Math.min(w, h) * 0.2;
      g.beginPath(); g.arc(x + w / 2, y + p + ar, ar, 0, Math.PI * 2); g.fillStyle = vgrad(g, x, y, x + w, y + h, acc, C.pink); g.fill();
      line(g, x + w * 0.25, y + p + ar * 2 + p * 0.8, w * 0.5, Math.max(3, h * 0.05), C.muted);
      line(g, x + w * 0.32, y + p + ar * 2 + p * 0.8 + h * 0.09, w * 0.36, Math.max(3, h * 0.04), C.faint);
      var bh4 = Math.max(9, h * 0.13);
      rr(g, x + w * 0.22, y + h - p - bh4, w * 0.56, bh4, bh4 / 2); g.fillStyle = rgba(acc, 0.85); g.fill();
    } else if (kind === 'form') {
      line(g, x + p, y + p, w * 0.42, Math.max(4, h * 0.06), C.muted);
      line(g, x + p, y + p + h * 0.1, w * 0.62, Math.max(3, h * 0.04), C.faint);
      var fh = h * 0.17, fy = y + h * 0.36;
      rr(g, x + p, fy, w - 2 * p, fh, 6); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill();
      g.lineWidth = o.error ? 1.6 : 1; g.strokeStyle = o.error ? rgba(C.red, 0.4 + 0.6 * o.error) : C.line; g.stroke();
      for (k = 0; k < 6; k++) { g.beginPath(); g.arc(x + p + 10 + k * 8, fy + fh / 2, 2.2, 0, Math.PI * 2); g.fillStyle = C.muted; g.fill(); }
      if (o.error) { line(g, x + p, fy + fh + 5, w * 0.46, 4, rgba(C.red, o.error)); }
      var bh5 = h * 0.17;
      rr(g, x + p, y + h - p - bh5, w - 2 * p, bh5, 7); g.fillStyle = vgrad(g, x, 0, x + w, 0, '#6d28d9', '#a78bfa'); g.fill();
      line(g, x + w / 2 - w * 0.12, y + h - p - bh5 / 2 - 2, w * 0.24, 4, 'rgba(255,255,255,.85)');
    } else if (kind === 'tile') {
      var ts = Math.min(w, h) * 0.36;
      rr(g, x + w / 2 - ts / 2, y + h * 0.18, ts, ts, ts * 0.28);
      g.fillStyle = vgrad(g, x, y, x + w, y + h, acc, o.accent2 || C.pink); g.fill();
      g.beginPath(); g.arc(x + w / 2, y + h * 0.18 + ts / 2, ts * 0.2, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
      line(g, x + w * 0.24, y + h * 0.66, w * 0.52, Math.max(3, h * 0.055), C.muted);
      line(g, x + w * 0.32, y + h * 0.78, w * 0.36, Math.max(3, h * 0.045), C.faint);
    } else if (kind === 'bar') {
      var dd = h * 0.24;
      g.beginPath(); g.arc(x + p + dd, y + h / 2, dd, 0, Math.PI * 2); g.fillStyle = acc; g.fill();
      line(g, x + p * 2 + dd * 2, y + h / 2 - 3, w * 0.25, 6, C.muted);
      for (k = 0; k < 3; k++) { line(g, x + w * (0.5 + k * 0.12), y + h / 2 - 2.5, w * 0.08, 5, C.faint); }
      rr(g, x + w - p - w * 0.12, y + h * 0.25, w * 0.12, h * 0.5, h * 0.25); g.fillStyle = vgrad(g, x, 0, x + w, 0, '#7c3aed', '#c084fc'); g.fill();
    } else {
      line(g, x + p, y + p, w * 0.5, Math.max(3, h * 0.06), C.muted);
      line(g, x + p, y + p + h * 0.14, w * 0.7, Math.max(3, h * 0.05), C.faint);
      line(g, x + p, y + p + h * 0.26, w * 0.4, Math.max(3, h * 0.05), C.faint);
    }
    g.restore();
  }

  // a SaaS dashboard, laid out inside (x, y, w, h); returns the element rectangles
  function dashLayout(x, y, w, h) {
    var sb = w * 0.17, tb = h * 0.14, pad = w * 0.022;
    var cx = x + sb + pad, cw = w - sb - pad * 2, cy = y + tb + pad * 0.4;
    var kw = (cw - pad * 2) / 3, kh = h * 0.25;
    var kpi = [0, 1, 2].map(function (i) { return { x: cx + i * (kw + pad), y: cy, w: kw, h: kh }; });
    var ry = cy + kh + pad, rh = y + h - pad - ry;
    var nav = [0, 1, 2, 3, 4].map(function (i) { return { x: x + pad * 0.8, y: y + tb + i * h * 0.095, w: sb - pad * 1.6, h: h * 0.065 }; });
    return {
      frame: { x: x, y: y, w: w, h: h }, sidebar: { x: x, y: y, w: sb, h: h }, kpi: kpi, nav: nav,
      chart: { x: cx, y: ry, w: cw * 0.6 - pad / 2, h: rh },
      list: { x: cx + cw * 0.6 + pad / 2, y: ry, w: cw * 0.4 - pad / 2, h: rh },
      search: { x: cx, y: y + tb * 0.26, w: cw * 0.38, h: tb * 0.48 },
      button: { x: x + w - pad - w * 0.13, y: y + tb * 0.26, w: w * 0.13, h: tb * 0.48 },
      avatar: { x: x + w - pad - w * 0.13 - tb * 0.62, y: y + tb * 0.26, w: tb * 0.48, h: tb * 0.48 }
    };
  }
  function dash(g, D, o) {
    o = o || {};
    var F = D.frame, k;
    g.save();
    g.shadowColor = 'rgba(4,1,14,.55)'; g.shadowBlur = 24 * (o.px || 2); g.shadowOffsetY = 8 * (o.px || 2);
    rr(g, F.x, F.y, F.w, F.h, 14); g.fillStyle = '#120c22'; g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = C.line; g.lineWidth = 1; g.stroke();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(F.x, F.y, D.sidebar.w, F.h);
    g.beginPath(); g.arc(F.x + D.sidebar.w * 0.24, F.y + F.h * 0.07, F.h * 0.028, 0, Math.PI * 2); g.fillStyle = C.v; g.fill();
    line(g, F.x + D.sidebar.w * 0.36, F.y + F.h * 0.06, D.sidebar.w * 0.44, F.h * 0.022, C.muted);
    D.nav.forEach(function (n, i) {
      if (i === 1) { rr(g, n.x, n.y, n.w, n.h, n.h * 0.35); g.fillStyle = vgrad(g, n.x, 0, n.x + n.w, 0, rgba('#7c3aed', 0.9), rgba('#a78bfa', 0.6)); g.fill(); }
      g.beginPath(); g.arc(n.x + n.h * 0.6, n.y + n.h / 2, n.h * 0.18, 0, Math.PI * 2); g.fillStyle = i === 1 ? '#fff' : C.faint; g.fill();
      line(g, n.x + n.h * 1.1, n.y + n.h / 2 - n.h * 0.1, n.w * (0.42 + 0.08 * (i % 3)), n.h * 0.2, i === 1 ? 'rgba(255,255,255,.9)' : C.faint);
    });
    rr(g, D.search.x, D.search.y, D.search.w, D.search.h, D.search.h / 2); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.strokeStyle = C.line; g.stroke();
    line(g, D.search.x + D.search.h * 0.9, D.search.y + D.search.h / 2 - 2, D.search.w * 0.3, 4, C.faint);
    var A = D.avatar;
    g.beginPath(); g.arc(A.x + A.w / 2, A.y + A.h / 2, A.h / 2, 0, Math.PI * 2); g.fillStyle = vgrad(g, A.x, A.y, A.x + A.w, A.y + A.h, C.pink, C.v); g.fill();
    var B = D.button;
    rr(g, B.x, B.y, B.w, B.h, B.h / 2); g.fillStyle = vgrad(g, B.x, 0, B.x + B.w, 0, '#7c3aed', '#c084fc'); g.fill();
    line(g, B.x + B.w * 0.28, B.y + B.h / 2 - 2, B.w * 0.44, 4, 'rgba(255,255,255,.9)');
    var vals = ['$48.2k', '12,480', '98.6%'], accs = [C.v, C.pink, C.blue];
    for (k = 0; k < 3; k++) {
      if (o.skip && o.skip.indexOf('kpi' + k) >= 0) { continue; }
      var R = D.kpi[k];
      card(g, R.x, R.y, R.w, R.h, { kind: 'kpi', value: vals[k], accent: accs[k], seed: k * 2, shadow: false, r: 10 });
    }
    if (!(o.skip && o.skip.indexOf('chart') >= 0)) { card(g, D.chart.x, D.chart.y, D.chart.w, D.chart.h, { kind: 'chart', shadow: false, r: 10 }); }
    if (!(o.skip && o.skip.indexOf('list') >= 0)) { card(g, D.list.x, D.list.y, D.list.w, D.list.h, { kind: 'list', shadow: false, r: 10 }); }
    g.restore();
  }

  // pointer artwork (same outlines as the cursor layer the host builds), hotspot at (0, 0)
  var ARROW = [[0, 0], [0, 23], [5.3, 18.2], [8.7, 26], [12.2, 24.5], [8.9, 16.8], [16, 16.8]];
  var HAND = {
    v: [[-3, 3], [3, 3], [3, 10.5], [6.2, 10.2], [9, 11.4], [11.6, 12.4], [14, 14.4], [14.6, 20], [11.5, 27], [2, 27], [-5.8, 18.8], [-5.2, 15.6], [-3, 16.6]],
    i: [[0, 0], [0, -4.2], [0, 0], [0, -2], [0, -2], [0, -2], [0, -2], [0, -3], [2.2, 0], [0, 0], [1.8, 2.2], [-1.4, 0.6], [0, 0]],
    o: [[0, -4.2], [0, 0], [0, -2], [0, -2], [0, -2], [0, -2], [0, 0], [0, 3], [0, 0], [-3.2, 0], [-1.2, -1.4], [1.2, -0.4], [0, 0]]
  };
  function pointer(g, x, y, s, hand, color, alpha, px) {
    if (alpha !== undefined && alpha <= 0.01) { return; }
    g.save();
    g.globalAlpha *= (alpha === undefined ? 1 : alpha);
    g.translate(x, y); g.scale(s, s);
    g.beginPath();
    if (!hand) {
      ARROW.forEach(function (p, i) { if (i) { g.lineTo(p[0], p[1]); } else { g.moveTo(p[0], p[1]); } });
    } else {
      var v = HAND.v, I = HAND.i, O = HAND.o, n = v.length;
      g.moveTo(v[0][0], v[0][1]);
      for (var k = 1; k <= n; k++) {
        var a = v[k - 1], b = v[k % n], oa = O[k - 1], ib = I[k % n];
        g.bezierCurveTo(a[0] + oa[0], a[1] + oa[1], b[0] + ib[0], b[1] + ib[1], b[0], b[1]);
      }
    }
    g.closePath();
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 5 * (px || 2); g.shadowOffsetY = 2 * (px || 2);
    g.fillStyle = color || '#fff'; g.fill();
    g.shadowColor = 'transparent';
    g.lineWidth = 1.6; g.lineJoin = 'round'; g.strokeStyle = '#140f1f'; g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------ text layout on the stage
  var blockCache = new Map();
  // text laid out in units (letters / words / lines), centred on (cx, cy) and fitted to maxW x maxH
  function textBlock(g, text, o) {
    o = o || {};
    text = String(text || '').replace(/\u0003/g, '\n');
    var lines = text.split(/\r\n|\r|\n/).slice(0, 4);
    text = lines.join('\n');
    var key = [SF.arabic.ver, text, o.split, o.size, o.maxW, o.maxH, o.weight, o.cx, o.cy, RO.sig].join('|');
    var hit = blockCache.get(key);
    if (hit) { return hit; }
    var weight = o.weight || 700, base = fsz(o.size || 56);
    if (RO.maxW) { o = Object.assign({}, o, { maxW: RO.maxW, maxH: RO.maxH || H * 0.9 }); }
    g.save();
    g.font = font(base, weight, text);
    g.direction = isRTL(text) ? 'rtl' : 'ltr';
    var wmax = 1;
    lines.forEach(function (ln) { wmax = Math.max(wmax, g.measureText(ln).width); });
    g.restore();
    var size = Math.min(base, base * (o.maxW || 540) / wmax, (o.maxH || 240) / (lines.length * 1.3));
    size = Math.max(9, Math.floor(size * 2) / 2);
    var f = font(size, weight, text), lh = size * 1.3;
    var L = SF.arabic.layout(g, text, f, o.split || 'letters', lh);
    // ink extent above the first baseline and below the last one (Arabic tails reach well below the baseline)
    g.save();
    g.font = f; g.direction = isRTL(text) ? 'rtl' : 'ltr';
    var m0 = g.measureText(lines[0] || ' '), m1 = g.measureText(lines[lines.length - 1] || ' ');
    g.restore();
    var asc = Math.max(num(m0.actualBoundingBoxAscent, 0), size * 0.6), desc = Math.max(num(m1.actualBoundingBoxDescent, 0), size * 0.02);
    var cx = (o.cx === undefined ? W / 2 : o.cx) + RO.dx, cy = (o.cy === undefined ? H / 2 : o.cy) + RO.dy;
    var bx = cx - L.width / 2, by = cy - L.height / 2;
    var units = L.units.map(function (u) {
      var lcy = by + u.line * lh + lh / 2;
      return { s: u.s, idx: u.idx, line: u.line, x: bx + u.x, w: u.w, cx: bx + u.x + u.w / 2, cy: lcy, base: lcy + size * 0.36 };
    });
    // visual order (left to right), used by effects that work on screen position
    units.slice().sort(function (a, b) { return a.line - b.line || a.cx - b.cx; }).forEach(function (u, i) { u.vis = i; });
    var res = {
      units: units, font: f, size: size, lh: lh, rtl: L.rtl, text: text, cx: cx, cy: cy,
      x: bx, y: by, w: L.width, h: L.height,
      lines: L.lines.map(function (ln, i) { return { w: ln.w, x: cx - ln.w / 2, cy: by + i * lh + lh / 2, s: lines[i] }; }),
      // bounds as sourceRectAtTime would report them (ink box of the glyphs)
      rect: { x: bx - size * 0.06, y: by + lh / 2 + size * 0.36 - asc - size * 0.04, w: L.width + size * 0.12,
        h: (L.height - lh) + asc + desc + size * 0.08 }
    };
    if (blockCache.size > 60) { blockCache.clear(); }
    blockCache.set(key, res);
    return res;
  }
  // draws one unit with a transform about its centre: {dx, dy, s | sx, sy, rot (deg), a, blur, color}
  function drawUnit(g, u, blk, tf) {
    tf = tf || {};
    var a = tf.a === undefined ? 1 : tf.a;
    if (a <= 0.004) { return; }
    var s = tf.s === undefined ? 1 : tf.s, sx = tf.sx === undefined ? s : tf.sx, sy = tf.sy === undefined ? s : tf.sy;
    if (Math.abs(sx) < 0.002 || Math.abs(sy) < 0.002) { return; }
    g.save();
    g.globalAlpha *= clamp(a, 0, 1);
    if (tf.blur > 0.25) { g.filter = 'blur(' + tf.blur.toFixed(2) + 'px)'; }
    g.translate(u.cx + (tf.dx || 0), u.cy + (tf.dy || 0));
    if (tf.rot) { g.rotate(tf.rot * Math.PI / 180); }
    if (sx !== 1 || sy !== 1) { g.scale(sx, sy); }
    g.font = blk.font; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = blk.rtl ? 'rtl' : 'ltr';
    g.fillStyle = tf.color || ink();
    g.fillText(u.s, -u.w / 2, u.base - u.cy);
    g.restore();
  }

  // maps the wipe axis: u runs along direction d (0..A), v across it (0..B), inside rect R
  function wipeAxis(R, d) {
    var horiz = d === 'ltr' || d === 'rtl';
    return {
      A: horiz ? R.w : R.h, B: horiz ? R.h : R.w,
      at: function (u, v) {
        if (d === 'rtl') { return [R.x + R.w - u, R.y + v]; }
        if (d === 'ttb') { return [R.x + v, R.y + u]; }
        if (d === 'btt') { return [R.x + v, R.y + R.h - u]; }
        return [R.x + u, R.y + v];
      },
      // a polygon covering u in [u0, u1] over the full width (v in [v0, v1])
      band: function (g, u0, u1, v0, v1) {
        var a = this.at(u0, v0), b = this.at(u1, v0), c = this.at(u1, v1), e = this.at(u0, v1);
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(e[0], e[1]); g.closePath();
      }
    };
  }

  // ------------------------------------------------------------------ stage
  function createStage(canvas, hooks) {
    hooks = hooks || {};
    var g = canvas.getContext('2d');
    var st = { id: null, p: {}, env: {}, t: 0, dur: 4, playing: true, raf: 0, last: 0, scale: 1, running: false, drag: null, hoverHandle: null };
    var ptr = { inside: false, x: W / 2, y: H / 2, hist: [] };
    var bgc = {}, pool = [], poolIdx = 0;

    function resize() {
      var r = canvas.getBoundingClientRect();
      if (r.width < 2) { return false; }
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var pw = Math.round(r.width * dpr), ph = Math.round(r.width * dpr * H / W);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; bgc = {}; }
      st.scale = pw / W;
      return true;
    }
    // an offscreen layer the size of the stage, cleared, with the stage transform
    function layer() {
      var c = pool[poolIdx];
      if (!c) { c = document.createElement('canvas'); pool[poolIdx] = c; }
      poolIdx++;
      if (c.width !== canvas.width || c.height !== canvas.height) { c.width = canvas.width; c.height = canvas.height; }
      var x = c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1; x.filter = 'none'; x.globalCompositeOperation = 'source-over'; x.shadowColor = 'transparent';
      x.clearRect(0, 0, c.width, c.height);
      x.setTransform(st.scale, 0, 0, st.scale, 0, 0);
      return x;
    }
    // draws layer x onto dst: {a, blur (stage px), op}
    function blit(dst, x, o) {
      o = o || {};
      dst.save();
      dst.setTransform(1, 0, 0, 1, 0, 0);
      dst.globalAlpha = o.a === undefined ? 1 : clamp(o.a, 0, 1);
      if (o.blur > 0.2) { dst.filter = 'blur(' + (o.blur * st.scale).toFixed(2) + 'px)'; }
      if (o.op) { dst.globalCompositeOperation = o.op; }
      dst.drawImage(x.canvas, 0, 0);
      dst.restore();
    }
    // the stage background (cached per size)
    function backdrop(dst, light) {
      var key = light ? 'l' : 'd', c = bgc[key];
      if (!c) {
        c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
        var x = c.getContext('2d');
        x.setTransform(st.scale, 0, 0, st.scale, 0, 0);
        x.fillStyle = light ? vgrad(x, 0, 0, W, H, '#f7f4ff', '#e6defa') : vgrad(x, 0, 0, W, H, '#0c0720', '#180d36');
        x.fillRect(0, 0, W, H);
        var r1 = x.createRadialGradient(W * 0.86, -30, 10, W * 0.86, -30, 320);
        r1.addColorStop(0, rgba('#7c3aed', light ? 0.16 : 0.38)); r1.addColorStop(1, rgba('#7c3aed', 0));
        x.fillStyle = r1; x.fillRect(0, 0, W, H);
        var r2 = x.createRadialGradient(30, H + 40, 10, 30, H + 40, 300);
        r2.addColorStop(0, rgba('#c084fc', light ? 0.14 : 0.24)); r2.addColorStop(1, rgba('#c084fc', 0));
        x.fillStyle = r2; x.fillRect(0, 0, W, H);
        x.fillStyle = light ? 'rgba(76,29,149,.08)' : 'rgba(196,181,253,.07)';
        for (var yy = 12; yy < H; yy += 24) { for (var xx = 12; xx < W; xx += 24) { x.fillRect(xx, yy, 1.3, 1.3); } }
        bgc[key] = c;
      }
      dst.save(); dst.setTransform(1, 0, 0, 1, 0, 0); dst.drawImage(c, 0, 0); dst.restore();
    }

    function now() { return performance.now() / 1000; }
    function pointerAt(ago) {
      var h = ptr.hist, tt = now() - ago;
      if (!h.length) { return null; }
      for (var i = h.length - 1; i >= 0; i--) { if (h[i].t <= tt) { return [h[i].x, h[i].y]; } }
      return [h[0].x, h[0].y];
    }
    function toStage(e) {
      var r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
    }
    function pv() { return (SF.previews || {})[st.id] || null; }
    function handles() {
      var P = pv();
      if (!P || !P.handles) { return []; }
      try { return P.handles(st.p, envFor(st.t)) || []; } catch (e) { return []; }
    }
    function hit(x, y) {
      var hs = handles(), best = null, bd = 16;
      hs.forEach(function (h) { var d = Math.sqrt((h.x - x) * (h.x - x) + (h.y - y) * (h.y - y)); if (d < bd) { bd = d; best = h; } });
      return best;
    }
    canvas.addEventListener('pointermove', function (e) {
      var q = toStage(e);
      ptr.inside = true; ptr.x = q[0]; ptr.y = q[1];
      ptr.hist.push({ t: now(), x: q[0], y: q[1] });
      while (ptr.hist.length > 2 && ptr.hist[0].t < now() - 2) { ptr.hist.shift(); }
      if (st.drag) {
        if (hooks.onHandle) { hooks.onHandle(st.drag, [clamp(q[0] / W, 0, 1), clamp(q[1] / H, 0, 1)]); }
        return;
      }
      var h = hit(q[0], q[1]);
      st.hoverHandle = h ? h.id : null;
      canvas.style.cursor = h ? 'grab' : '';
    });
    canvas.addEventListener('pointerleave', function () { ptr.inside = false; ptr.hist = []; st.hoverHandle = null; });
    canvas.addEventListener('pointerdown', function (e) {
      var q = toStage(e), h = hit(q[0], q[1]);
      // a preview may answer a click on the stage (the sound tools play from where you click)
      if (!h) { var P0 = pv(); if (P0 && P0.press) { try { P0.press(q[0] / W, q[1] / H, st.p); } catch (err0) {} } return; }
      st.drag = h.id;
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    function endDrag(e) {
      if (!st.drag) { return; }
      var id = st.drag;
      st.drag = null;
      canvas.style.cursor = '';
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      if (hooks.onHandleEnd) { hooks.onHandleEnd(id); }
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    function envFor(t) {
      var e = st.env, cw = e.compW || 1920;
      return {
        t: t, dur: st.dur, p: st.p, W: W, H: H, k: W / cw, px: st.scale, g: g,
        text: e.text || 'SaaSFlow', rtl: isRTL(e.text), target: e.target || 'card', lang: e.lang || 'en', n: e.n || 0,
        compW: cw, compH: e.compH || 1080, light: false,
        ptr: { inside: ptr.inside, x: ptr.x, y: ptr.y, at: pointerAt }, now: now(), dragging: st.drag,
        layer: layer, blit: blit, backdrop: backdrop, clean: !!(e.ro && e.ro.clean)
      };
    }
    function drawHandles(env) {
      var hs = handles();
      hs.forEach(function (h) {
        var on = st.drag === h.id || st.hoverHandle === h.id;
        g.save();
        g.beginPath(); g.arc(h.x, h.y, on ? 11 : 9, 0, Math.PI * 2);
        g.fillStyle = rgba('#8b5cf6', on ? 0.35 : 0.2); g.fill();
        g.beginPath(); g.arc(h.x, h.y, on ? 7 : 6, 0, Math.PI * 2);
        g.fillStyle = vgrad(g, h.x - 6, h.y - 6, h.x + 6, h.y + 6, '#7c3aed', '#c4b5fd'); g.fill();
        g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke();
        if (h.label) {
          g.font = '700 8px ' + FONT_EN; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
          g.fillText(h.label, h.x, h.y + 0.5);
        }
        g.restore();
      });
    }
    // motion blur: the frame averaged over the shutter, centred on the frame like a -angle/2 phase
    // (1 = 180 degrees = half a frame)
    function drawBlurred(P, tt, amount, light) {
      var fps = num(st.env.fps, 30) || 30, span = amount * 0.5 / fps;
      var n = Math.round(clamp(6 + amount * 4, 6, 16));
      var acc = layer(), base = poolIdx;
      for (var k = 0; k < n; k++) {
        poolIdx = base; // the preview's own layers reuse the same slots for every sample
        var x = layer();
        backdrop(x, light);
        x.save();
        try { P.draw(x, envFor(clamp(tt + span * ((k + 0.5) / n - 0.5), 0, st.dur))); }
        catch (err) { if (window.console) { console.error('[SaaSFlow preview]', st.id, err); } x.restore(); break; }
        x.restore();
        blit(acc, x, { a: 1 / (k + 1) }); // running mean
      }
      blit(g, acc);
    }
    function frame(ts) {
      st.raf = requestAnimationFrame(frame);
      var dt = st.last ? Math.min((ts - st.last) / 1000, 0.1) : 0;
      st.last = ts;
      if (!canvas.offsetParent || !resize()) { return; }
      var P = pv();
      var env0 = envFor(st.t);
      // a preview with its own clock (the sound tools: the time is where the sound is) drives the stage
      var clk = null;
      if (P && P.clock) { try { clk = P.clock(st.p, env0); } catch (errC) { clk = null; } }
      if (clk) {
        st.dur = Math.max(0.2, num(clk.dur, 1));
        st.t = clamp(num(clk.t, 0), 0, st.dur);
      } else {
        setRO(st.env.ro || null);
        try { st.dur = Math.max(0.5, P && P.dur ? num(P.dur(st.p, env0), 4) : 4); } catch (errD) { st.dur = 4; }
        setRO(null);
        if (st.playing && !st.drag) {
          st.t += dt;
          if (st.t >= st.dur) { st.t = st.t % st.dur; }
        }
        if (st.t > st.dur) { st.t = st.t % st.dur; }
      }
      var tt = st.t;
      if (st.drag && P && P.setupTime) { tt = P.setupTime(st.p, env0); }
      var env = envFor(tt);
      poolIdx = 0;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.filter = 'none'; g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(st.scale, 0, 0, st.scale, 0, 0);
      if (!(P && P.light)) { backdrop(g, false); } else { backdrop(g, true); }
      if (P && P.draw) {
        var mb = st.p && st.p.mb ? clamp(num(st.p.mbAmount, 100), 0, 400) / 100 : 0;
        setRO(st.env.ro || null);
        if (mb > 0.01) { drawBlurred(P, tt, mb, !!P.light); }
        else {
          g.save();
          try { P.draw(g, env); } catch (err) { if (window.console) { console.error('[SaaSFlow preview]', st.id, err); } }
          g.restore();
        }
        var fr = st.env.ro && st.env.ro.frame;
        setRO(null);
        if (fr && fr.length === 4) {
          g.save(); g.strokeStyle = 'rgba(196,181,253,.35)'; g.lineWidth = 1; g.setLineDash([5, 4]); g.strokeRect(fr[0], fr[1], fr[2], fr[3]); g.restore();
        }
        drawHandles(env);
      }
      if (hooks.onTick) { hooks.onTick(st.t, st.dur, clk ? !!clk.playing : st.playing); }
    }

    // a preview that owns the transport (P.transport(cmd, p, arg)) gets play / pause / seek; null = it has none
    function tp(cmd, a) {
      var P = pv();
      if (!P || !P.transport) { return null; }
      var r;
      try { r = P.transport(cmd, st.p, a); } catch (e) { r = false; }
      return r === undefined ? true : r;
    }
    var api = {
      set: function (id, p, env) { if (id !== st.id) { tp('stop'); st.t = 0; } st.id = id; st.p = p || {}; st.env = env || {}; },
      params: function (p) { st.p = p || {}; },
      env: function (e) { st.env = e || {}; },
      start: function () { if (!st.running) { st.running = true; st.last = 0; st.raf = requestAnimationFrame(frame); } },
      stop: function () { st.running = false; cancelAnimationFrame(st.raf); tp('stop'); },
      play: function () { if (tp('play') === null) { st.playing = true; } },
      pause: function () { if (tp('pause') === null) { st.playing = false; } },
      toggle: function () { var r = tp('toggle'); if (r !== null) { return !!r; } st.playing = !st.playing; return st.playing; },
      restart: function () { if (tp('restart') === null) { st.t = 0; st.playing = true; } },
      // back to the start without asking the preview (opening a tool must not start a sound)
      reset: function () { st.t = 0; st.playing = true; },
      seek: function (t) { if (tp('seek', clamp(t, 0, st.dur)) === null) { st.t = clamp(t, 0, st.dur); } },
      get playing() {
        var P = pv();
        if (P && P.clock) { try { var c = P.clock(st.p, envFor(st.t)); if (c) { return !!c.playing; } } catch (e) {} }
        return st.playing;
      },
      get time() { return st.t; },
      get duration() { return st.dur; }
    };
    return api;
  }

  // a preview drawn frame by frame at cw x ch on a clear background (the text tools in Premiere Pro): the frame is the
  // part of the stage the live preview shows inside its frame guide (the frame fitted in the stage's middle), so the
  // stage covers the canvas; base = { text, lang, compW, compH, ro }
  function renderer(cw, ch) {
    var canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    var g = canvas.getContext('2d'), sc = Math.max(cw / W, ch / H), ox = (cw - W * sc) / 2, oy = (ch - H * sc) / 2, pool = [], pi = 0;
    function prep(x) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1; x.filter = 'none'; x.globalCompositeOperation = 'source-over'; x.shadowColor = 'transparent';
      x.clearRect(0, 0, cw, ch);
      x.setTransform(sc, 0, 0, sc, ox, oy);
      return x;
    }
    function layer() {
      var c = pool[pi];
      if (!c) { c = document.createElement('canvas'); c.width = cw; c.height = ch; pool[pi] = c; }
      pi++;
      return prep(c.getContext('2d'));
    }
    function blit(dst, x, o) {
      o = o || {};
      dst.save();
      dst.setTransform(1, 0, 0, 1, 0, 0);
      dst.globalAlpha = o.a === undefined ? 1 : clamp(o.a, 0, 1);
      if (o.blur > 0.2) { dst.filter = 'blur(' + (o.blur * sc).toFixed(2) + 'px)'; }
      if (o.op) { dst.globalCompositeOperation = o.op; }
      dst.drawImage(x.canvas, 0, 0);
      dst.restore();
    }
    function envOf(p, base, t, dur) {
      var text = base.text || 'SaaSFlow';
      return { t: t, dur: dur, p: p, W: W, H: H, k: 1 / sc, px: sc, g: g, text: text, rtl: isRTL(text), target: 'text', lang: base.lang || 'en', n: 1,
        compW: base.compW || cw, compH: base.compH || ch, light: false, ptr: { inside: false, x: W / 2, y: H / 2, at: function () { return null; } }, now: t,
        dragging: null, layer: layer, blit: blit, backdrop: function () {}, clean: true };
    }
    function run(fn) { setRO(Object.assign({}, base0 || {}, { clean: true })); try { return fn(); } finally { setRO(null); } }
    var base0 = null;
    return {
      canvas: canvas, scale: sc, ox: ox, oy: oy,
      dur: function (id, p, base) {
        var P = (SF.previews || {})[id];
        base0 = base.ro; pi = 0; prep(g);
        return run(function () { return Math.max(0.2, P && P.dur ? num(P.dur(p, envOf(p, base, 0, 4)), 4) : 4); });
      },
      draw: function (id, p, base, t, dur) {
        var P = (SF.previews || {})[id];
        base0 = base.ro; pi = 0; prep(g);
        if (P && P.draw) { run(function () { g.save(); try { P.draw(g, envOf(p, base, t, dur)); } finally { g.restore(); } }); }
        return canvas;
      }
    };
  }

  // fonts used on the canvas: load them up front, then re-measure
  function loadFonts() {
    if (!document.fonts || !document.fonts.load) { return; }
    var jobs = [
      document.fonts.load('700 40px "SF Inter"', 'Ab1'), document.fonts.load('600 40px "SF Inter"', 'Ab1'),
      document.fonts.load('700 40px "SF Plex Arabic"', 'ابت'), document.fonts.load('600 40px "SF Plex Arabic"', 'ابت')
    ];
    Promise.all(jobs).then(function () { if (SF.arabic) { SF.arabic.clear(); } blockCache.clear(); }, function () {});
    document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', function () { if (SF.arabic) { SF.arabic.clear(); } blockCache.clear(); });
  }
  loadFonts();

  SF.pv = {
    W: W, H: H, C: C, E: E, Ei: Ei, EASE_IDX: EASE_IDX, clamp: clamp, mix: mix, smooth: smooth, num: num, rnd: rnd, noise: noise, bezier: bezier,
    hex2rgb: hex2rgb, rgba: rgba, mixRGB: mixRGB, css: css, rr: rr, line: line, vgrad: vgrad, card: card, dash: dash, dashLayout: dashLayout,
    pointer: pointer, font: font, isRTL: isRTL, textBlock: textBlock, drawUnit: drawUnit, wipeAxis: wipeAxis, FONT_AR: FONT_AR, FONT_EN: FONT_EN,
    setRO: setRO, ro: ro, ink: ink, fs: fsz, renderer: renderer
  };
  SF.createStage = createStage;
})();
