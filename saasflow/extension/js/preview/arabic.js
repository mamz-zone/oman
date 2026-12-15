/* SaaSFlow preview - text layout for per-letter animation, with Arabic shaping.
 * Drawing Arabic letters one by one breaks their joins, so each letter is drawn with a zero-width joiner
 * (U+200D) on every side that connects: the font then picks the correct initial / medial / final form,
 * exactly as in the whole word. Lam-alef stays one unit, marks stay with their letter, and runs of Latin
 * text or digits inside Arabic keep their own left-to-right order. */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var ZWJ = '‍';

  function inRanges(c, ranges) {
    for (var i = 0; i < ranges.length; i += 2) { if (c >= ranges[i] && c <= ranges[i + 1]) { return true; } }
    return false;
  }
  // Unicode joining types (ArabicShaping.txt), common Arabic, Persian and Urdu letters
  var R_JOIN = [0x0622, 0x0625, 0x0627, 0x0627, 0x0629, 0x0629, 0x062F, 0x0632, 0x0648, 0x0648, 0x0671, 0x0673, 0x0675, 0x0677,
    0x0688, 0x0699, 0x06C0, 0x06C0, 0x06C3, 0x06CB, 0x06CD, 0x06CD, 0x06CF, 0x06CF, 0x06D2, 0x06D3, 0x06D5, 0x06D5, 0x06EE, 0x06EF,
    0x0759, 0x075B, 0x076B, 0x076C, 0x0771, 0x0771, 0x0773, 0x0774, 0x0778, 0x0779];
  var D_JOIN = [0x0626, 0x0626, 0x0628, 0x0628, 0x062A, 0x062E, 0x0633, 0x063F, 0x0640, 0x0640, 0x0641, 0x0647, 0x0649, 0x064A,
    0x066E, 0x066F, 0x0678, 0x0687, 0x069A, 0x06BF, 0x06C1, 0x06C2, 0x06CC, 0x06CC, 0x06CE, 0x06CE, 0x06D0, 0x06D1, 0x06FA, 0x06FC,
    0x06FF, 0x06FF, 0x0750, 0x0758, 0x075C, 0x076A, 0x076D, 0x0770, 0x0772, 0x0772, 0x0775, 0x0777, 0x077A, 0x077F, 0x08A0, 0x08AC];
  var T_JOIN = [0x0610, 0x061A, 0x064B, 0x065F, 0x0670, 0x0670, 0x06D6, 0x06DC, 0x06DF, 0x06E4, 0x06E7, 0x06E8, 0x06EA, 0x06ED, 0x08D3, 0x08FF];
  function jtype(ch) {
    var c = ch.charCodeAt(0);
    if (c < 0x0600 || c > 0x08FF) { return 'U'; }
    if (inRanges(c, T_JOIN)) { return 'T'; }
    if (c === 0x0623 || c === 0x0624) { return 'R'; }
    if (inRanges(c, R_JOIN)) { return 'R'; }
    if (inRanges(c, D_JOIN)) { return 'D'; }
    return 'U';
  }
  var RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
  var LTR_RE = /[A-Za-z0-9À-ɏ٠-٩۰-۹]/;
  function isRTLChar(ch) { return RTL_RE.test(ch) && !/[٠-٩۰-۹]/.test(ch); }
  function isAlef(ch) { var c = ch.charCodeAt(0); return c === 0x0622 || c === 0x0623 || c === 0x0625 || c === 0x0627; }

  // grapheme-ish clusters with contextual shaping strings
  function clusters(text) {
    var out = [], i = 0, n = text.length;
    while (i < n) {
      var ch = text.charAt(i), cl = { raw: ch, base: ch, last: ch };
      // surrogate pairs (emoji etc.)
      var code = text.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < n) { cl.raw += text.charAt(i + 1); i++; }
      i++;
      while (i < n && jtype(text.charAt(i)) === 'T') { cl.raw += text.charAt(i); i++; }
      // lam + alef ligature stays together
      if (ch === 'ل') {
        var j = i;
        if (j < n && isAlef(text.charAt(j))) {
          cl.raw += text.charAt(j); cl.last = text.charAt(j); i = j + 1;
          while (i < n && jtype(text.charAt(i)) === 'T') { cl.raw += text.charAt(i); i++; }
        }
      }
      cl.space = /^\s$/.test(ch);
      cl.rtl = isRTLChar(ch);
      cl.strong = cl.rtl || LTR_RE.test(ch);
      out.push(cl);
    }
    for (var k = 0; k < out.length; k++) {
      var c0 = out[k], prev = k > 0 ? out[k - 1] : null, next = k < out.length - 1 ? out[k + 1] : null;
      var tFirst = jtype(c0.base), tLast = jtype(c0.last);
      var joinPrev = !!prev && (tFirst === 'D' || tFirst === 'R') && jtype(prev.last) === 'D';
      var joinNext = !!next && tLast === 'D' && (jtype(next.base) === 'D' || jtype(next.base) === 'R');
      c0.s = (joinPrev ? ZWJ : '') + c0.raw + (joinNext ? ZWJ : '');
    }
    return out;
  }

  // visual x positions of clusters on one line. RTL paragraphs: runs of Latin text / digits keep LTR order.
  function placeLine(ctx, cls, rtl) {
    var widths = cls.map(function (c) { return ctx.measureText(c.s).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0);
    var xs = new Array(cls.length);
    if (!rtl) {
      var x = 0;
      for (var i = 0; i < cls.length; i++) { xs[i] = x; x += widths[i]; }
      return { xs: xs, widths: widths, total: total };
    }
    // split into runs: a run is LTR if it holds strong LTR characters (neutrals between them join the run)
    var runs = [], cur = null;
    for (var k = 0; k < cls.length; k++) {
      var c = cls[k];
      var dir = c.strong ? (c.rtl ? 'r' : 'l') : null;
      if (dir === null) { dir = (cur && cur.dir === 'l' && k + 1 < cls.length && cls[k + 1].strong && !cls[k + 1].rtl) ? 'l' : 'r'; }
      if (!cur || cur.dir !== dir) { cur = { dir: dir, idx: [] }; runs.push(cur); }
      cur.idx.push(k);
    }
    var right = total;
    runs.forEach(function (run) {
      var w = run.idx.reduce(function (a, j) { return a + widths[j]; }, 0);
      if (run.dir === 'r') {
        var xr = right;
        run.idx.forEach(function (j) { xr -= widths[j]; xs[j] = xr; });
      } else {
        var xl = right - w;
        run.idx.forEach(function (j) { xs[j] = xl; xl += widths[j]; });
      }
      right -= w;
    });
    return { xs: xs, widths: widths, total: total };
  }

  var cache = new Map();
  // unit: 'letters' | 'words' | 'lines'. Returns units with x (from the block's left edge), w, line index.
  function layout(ctx, text, font, unit, lineHeight) {
    var key = font + '|' + unit + '|' + text;
    if (cache.has(key)) { return cache.get(key); }
    ctx.save();
    ctx.font = font;
    var rtl = RTL_RE.test(text);
    // the paragraph direction changes how joined letters shape: an Arabic letter wrapped in joiners measures
    // (and draws) correctly only in an RTL context, whatever the direction of the panel itself
    ctx.direction = rtl ? 'rtl' : 'ltr';
    var lines = String(text).split(/\r\n|\r|\n|\u0003/);
    var res = { units: [], lines: [], rtl: rtl, width: 0, height: lines.length * lineHeight };
    var gi = 0;
    lines.forEach(function (ln, li) {
      var cls = clusters(ln);
      var pl = placeLine(ctx, cls, rtl);
      res.lines.push({ w: pl.total, y: li * lineHeight });
      res.width = Math.max(res.width, pl.total);
      if (unit === 'lines') {
        res.units.push({ s: ln, x: 0, w: pl.total, line: li, idx: gi++, whole: true });
      } else if (unit === 'words') {
        var k = 0;
        while (k < cls.length) {
          if (cls[k].space) { k++; continue; }
          var a = k;
          while (k < cls.length && !cls[k].space) { k++; }
          var x0 = Infinity, x1 = -Infinity, str = '';
          for (var m = a; m < k; m++) { x0 = Math.min(x0, pl.xs[m]); x1 = Math.max(x1, pl.xs[m] + pl.widths[m]); str += cls[m].raw; }
          res.units.push({ s: str, x: x0, w: x1 - x0, line: li, idx: gi++, whole: true });
        }
      } else {
        for (var q = 0; q < cls.length; q++) {
          if (cls[q].space) { continue; }
          res.units.push({ s: cls[q].s, x: pl.xs[q], w: pl.widths[q], line: li, idx: gi++ });
        }
      }
    });
    // centre every line inside the block
    res.units.forEach(function (u) { u.x += (res.width - res.lines[u.line].w) / 2; });
    ctx.restore();
    if (cache.size > 80) { cache.clear(); }
    cache.set(key, res);
    return res;
  }
  var ver = 0;
  // fonts finished loading: measurements taken with fallback fonts are stale
  function clear() { cache.clear(); ver++; }
  SF.arabic = {
    clusters: clusters, layout: layout, jtype: jtype, clear: clear,
    get ver() { return ver; },
    // right to left when there are Arabic letters: Arabic digits and signs alone keep the line's own way (an English
    // sentence with Arabic digits still reads left to right)
    isRTL: function (s) { return RTL_RE.test(String(s || '').replace(/[٠-٩۰-۹٪٫٬،؛؟]/g, '')); }
  };
})();
