/* SaaSFlow panel - the text tools in Premiere Pro.
 * Premiere Pro gives a script no text it can animate letter by letter, so the panel draws the tool's animation itself:
 * its live preview (the After Effects rig's own math) on a clear frame the size of the sequence, with the text, size,
 * place, colour and font you set. The frames are saved as numbered PNG pictures in a folder next to the project
 * (SaaSFlow Text) and Premiere Pro puts them on the sequence at the playhead as one clip (jsx/ppro.jsx, textApply). */
(function () {
  'use strict';
  var SF = window.SF;
  var IDS = ['textAnim', 'textPro', 'textWave', 'cinematicTitle', 'typing', 'scrambleText', 'wordRotator', 'counter', 'timer', 'textMaskSlide',
    'textSoftWipe', 'textHighlight', 'textUnderline', 'textBox', 'wordColor', 'kashida', 'harakat', 'arabicDigits', 'exploder'];
  // the tools that make their own text: the numbers, and the rotator (its words have their own boxes)
  var OWN = { counter: 1, timer: 1, wordRotator: 1 };
  // what an empty text box draws, where the panel's sample would show nothing of the tool
  var SAMPLE = {
    kashida: ['ابدأ رحلتك معنا اليوم', 'ابدأ رحلتك معنا اليوم'],
    harakat: ['مَرْحَبًا بِكُمْ فِي عَالَمِ الحَرَكَة', 'مَرْحَبًا بِكُمْ فِي عَالَمِ الحَرَكَة'],
    arabicDigits: ['Save 25% on 1,250.50 today?', 'خصم 25% على 1,250.50 ريال؟']
  };
  var MAX_FRAMES = 3600;
  var G = 'ppText';
  var TEXT = { id: 'ppText', type: 'text', multi: true, group: G, label: ['Text', 'النص'], def: '', live: true };
  var LOOK = [
    { id: 'ppSize', type: 'sl', group: G, label: ['Size', 'الحجم'], def: 90, min: 8, max: 600, step: 1, unit: 'px', live: true },
    { id: 'ppColor', type: 'co', group: G, label: ['Color', 'اللون'], def: '#ffffff', live: true },
    { id: 'ppWeight', type: 'dd', group: G, label: ['Weight', 'السماكة'], def: '700', live: true,
      items: [['400', 'Regular', 'عادي'], ['600', 'Semibold', 'متوسط'], ['700', 'Bold', 'عريض'], ['800', 'Extra Bold', 'عريض جدًا']] },
    { id: 'ppFont', type: 'text', group: G, label: ['Font (blank: SaaSFlow’s own)', 'الخط (فارغ: خط SaaSFlow)'], def: '', live: true },
    { id: 'ppX', type: 'sl', group: G, label: ['Across', 'أفقيًا'], def: 50, min: 0, max: 100, step: 0.5, unit: '%', live: true },
    { id: 'ppY', type: 'sl', group: G, label: ['Down', 'رأسيًا'], def: 50, min: 0, max: 100, step: 0.5, unit: '%', live: true },
    { id: 'ppLen', type: 'sl', group: G, label: ['Clip length (0: the animation’s own)', 'طول المقطع (0: مدة الحركة نفسها)'], def: 0, min: 0, max: 60, step: 0.1, unit: 's', live: true }
  ];
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function on(id) { return IDS.indexOf(id) >= 0; }
  function extras(id) { return (OWN[id] ? [] : [TEXT]).concat(LOOK); }
  function isPP() { return !!(SF.host && SF.host.app === 'PPRO'); }

  // the text drawn: the box (\n or a new line for a second line), or a sample
  function textOf(id, p, lang, t) {
    var s = String(p.ppText || '').replace(/\r\n?/g, '\n').replace(/\\n/g, '\n');
    if (s.replace(/\s+/g, '') !== '') { return s; }
    var d = SAMPLE[id];
    if (d) { return d[lang === 'ar' ? 1 : 0]; }
    return t ? t(lang === 'ar' ? 'sampleAr' : 'sampleEn') : 'SaaSFlow';
  }
  // the size, place, colour and font on the 640 x 360 stage that shows a w x h frame in its middle
  function roOf(p, w, h) {
    var V = SF.pv, u = Math.min(V.W / w, V.H / h);
    return {
      px: Math.max(num(p.ppSize, 90), 1) * u, dx: (num(p.ppX, 50) / 100 - 0.5) * w * u, dy: (num(p.ppY, 50) / 100 - 0.5) * h * u,
      maxW: 0.92 * w * u, maxH: 0.9 * h * u, color: /^#[0-9a-f]{6}$/i.test(String(p.ppColor || '')) ? String(p.ppColor) : '#ffffff',
      family: String(p.ppFont || ''), weight: num(p.ppWeight, 700) || 700, clean: true, cut: true, len: Math.max(num(p.ppLen, 0), 0),
      frame: [V.W / 2 - w * u / 2, V.H / 2 - h * u / 2, w * u, h * u]
    };
  }
  // the preview's env for a sequence c ({w, h, fps}): the live stage and the pictures draw the same
  function envOf(id, p, c, lang, t) {
    var w = Math.round(num(c && c.w, 1920)) || 1920, h = Math.round(num(c && c.h, 1080)) || 1080;
    return { text: textOf(id, p, lang, t), fromLayer: false, target: 'text', lang: lang, n: 1, compW: w, compH: h, fps: num(c && c.fps, 30) || 30, ro: roOf(p, w, h) };
  }
  function fontsReady(R) {
    if (!document.fonts || !document.fonts.load) { return Promise.resolve(); }
    var fam = R.family ? '"' + R.family.replace(/["\\;{}]/g, '') + '", ' : '';
    var all = Promise.all([document.fonts.load(R.weight + ' 40px ' + fam + '"SF Inter"', 'Aa'), document.fonts.load(R.weight + ' 40px ' + fam + '"SF Plex Arabic"', 'ابج')])
      .catch(function () {});
    return Promise.race([all, new Promise(function (r) { setTimeout(r, 1500); })]);
  }
  // one picture: the panel writes it itself (CEP), else Premiere Pro does
  function writeOne(api, id, dir, name, b64) {
    var cep = window.cep;
    if (cep && cep.fs && cep.fs.writeFile) {
      var w = cep.fs.writeFile(dir + '/' + name, b64, cep.encoding.Base64);
      if (w && w.err === 0) { return Promise.resolve(true); }
    }
    return api.call('query', id, { op: 'writePng', dir: dir, name: name, b64: b64 }).then(function (r) {
      if (!r || !r.ok) { throw r || { code: 'textWriteFailed' }; }
      return true;
    });
  }
  // draws tool id with settings p at sequence size c into numbered pictures: { dir, first, count, fps, w, h, name }
  // o: { size: {w, h, fps} (else the open sequence), under: a folder for the pictures' folder, name, quiet }
  function render(api, id, p, o) {
    o = o || {};
    var V = SF.pv, seq = (api.S && api.S.host && api.S.host.comp) || null;
    if (!o.size && !seq && SF.host.inAE) { return Promise.reject({ code: 'noComp' }); }
    var c = o.size || seq || { w: 1920, h: 1080, fps: 30 }, base = envOf(id, p, c, api.lang(), api.t), R = base.ro;
    var w = base.compW, h = base.compH, fps = base.fps, meta = (SF.tools && SF.tools.meta[id]) || {};
    var name = o.name || ('SaaSFlow ' + ((meta.name && meta.name[0]) || id));
    var rd = V.renderer(w, h), dur = rd.dur(id, p, base), len = R.len > 0 ? R.len : dur;
    var n = Math.max(1, Math.min(Math.round(len * fps), MAX_FRAMES)), stem = id + '_';
    function file(i) { return stem + ('0000' + i).slice(-5) + '.png'; }
    // outside Premiere Pro (the panel in a browser): nothing to write
    if (!SF.host.inAE) { return Promise.resolve({ dir: '', first: file(0), count: n, fps: fps, w: w, h: h, name: name }); }
    return fontsReady(R).then(function () {
      return api.call('query', id, { op: 'textDir', name: name, under: o.under || '' });
    }).then(function (d) {
      if (!d || !d.ok) { throw d || { code: 'textWriteFailed' }; }
      var dir = String(d.dir).replace(/\\/g, '/').replace(/\/+$/, ''), t0 = Date.now(), shown = 0;
      return new Promise(function (resolve, reject) {
        var i = 0;
        function step() {
          var t1 = Date.now(), chain = Promise.resolve();
          // a few frames a turn, so the panel keeps answering
          while (i < n && Date.now() - t1 < 60) {
            var b64 = rd.draw(id, p, base, i / fps, dur).toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
            chain = chain.then(writeOne.bind(null, api, id, dir, file(i), b64));
            i++;
          }
          chain.then(function () {
            if (!o.quiet && Date.now() - shown > 900 && i < n) { shown = Date.now(); api.toast('info', api.t('pp.rendering', { i: i, n: n })); }
            if (i < n) { setTimeout(step, 0); return; }
            resolve({ dir: dir, first: dir + '/' + file(0), count: n, fps: fps, w: w, h: h, name: name, ms: Date.now() - t0 });
          }, reject);
        }
        step();
      });
    });
  }
  // the Apply button: the pictures first, then Premiere Pro places them
  function prepare(api) { return render(api, api.S.tool, api.p()); }

  // the Premiere Pro panel in a browser (?app=ppro) answers for the host; the After Effects one keeps its own demo
  if (isPP()) {
    IDS.forEach(function (id) {
      SF.host.demoQ[id] = function (p) { return p.op === 'textDir' ? { ok: true, dir: '/Users/you/Documents/SaaSFlow Text/' + (p.name || id) } : { ok: true }; };
      SF.host.demoA[id] = function (p) { return { ok: true, code: 'applied', n: 1, msgKey: 'pp.textAdded', name: p.name || id, track: 2, frames: p.count || 0 }; };
    });
  }

  SF.ppText = { ids: IDS, on: on, own: OWN, extras: extras, textOf: textOf, roOf: roOf, envOf: envOf, render: render, prepare: prepare };
})();
