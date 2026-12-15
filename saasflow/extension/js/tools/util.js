/* SaaSFlow panel - Utilities catalogue (2.0): the effect stack editor, copying rigs, cleaning up */
(function () {
  'use strict';
  var SF = window.SF;
  if (SF.icons) {
    SF.icons.names.up = '<path d="M6 14l6-6 6 6"/>';
    SF.icons.names.down = '<path d="M6 10l6 6 6-6"/>';
    SF.icons.names.grip = '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>';
  }

  SF.tools.add({
    effectOrder: {
      sec: 'util.fxstack', need: 'layers', preview: 'text', action: true, widget: 'stack', noRun: true,
      icon: '<rect x="4" y="4" width="16" height="4" rx="1.5"/><rect x="4" y="10" width="16" height="4" rx="1.5" opacity=".6"/><rect x="4" y="16" width="16" height="4" rx="1.5" opacity=".35"/><path d="M21.5 7v10M20 15.5l1.5 1.5 1.5-1.5" />',
      name: ['Effect Order', 'ترتيب التأثيرات'],
      kw: ['effect order stack reorder layer effects glow shadow above below', 'ترتيب التأثيرات تقديم تأخير توهج ظل فوق تحت'],
      desc: ['Reorder the effects on a layer. Effects work top to bottom, so put Glow above Shadow and only the text glows, not its shadow. SaaSFlow rigs move as one block.', 'رتّب التأثيرات على الطبقة. التأثيرات تُطبّق من الأعلى للأسفل، فإذا وضعت التوهج فوق الظل يتوهج النص فقط بدون ظله. أدوات SaaSFlow تتحرك كوحدة كاملة.'],
      c: {}
    },
    copyRig: {
      sec: 'util.layers', need: 'two', preview: 'ui', action: true,
      icon: '<rect x="3" y="3" width="11" height="11" rx="2"/><rect x="10" y="10" width="11" height="11" rx="2" opacity=".55"/><path d="M15 6.5h3.5V10" opacity=".8"/>',
      name: ['Copy Rigs', 'نسخ التأثيرات'],
      kw: ['copy paste rigs effects settings match layers', 'نسخ لصق تأثيرات اعدادات طبقات'],
      desc: ['Copies every SaaSFlow look and animation from the first selected layer, with its settings, onto the other selected layers.', 'ينسخ كل تأثيرات وحركات SaaSFlow من أول طبقة محددة، بنفس الإعدادات، إلى بقية الطبقات المحددة.'],
      runLabel: ['Copy to the other layers', 'انسخ إلى بقية الطبقات'],
      c: {}
    },
    selfCheck: {
      sec: 'util.check', need: 'none', preview: 'ui', action: true, widget: 'checkReport', noRun: true,
      icon: '<path d="M9 3.5h6M10 3.5v5.2L5 18a2 2 0 0 0 1.8 2.9h10.4A2 2 0 0 0 19 18l-5-9.3V3.5"/><path d="M7.5 14h9" opacity=".55"/>',
      name: ['Self Check', 'فحص الأدوات'],
      kw: ['self check test diagnose report debug problem bug after effects all tools every tool full', 'فحص اختبار تشخيص تقرير مشكلة خطأ تجربة كل الأدوات شامل'],
      desc: ['Tries every SaaSFlow tool (or one group, or the quick set) on test comps the size of yours. After Effects measures what each tool made and saves a picture of it at three moments; the pictures of each group go on contact sheets. Send the report and the sheets with your bug report.',
        'يجرّب كل أدوات SaaSFlow (أو مجموعة واحدة، أو الفحص السريع) على تركيبات اختبار بنفس مقاس تركيبتك. يقيس أفتر إفكتس ما صنعته كل أداة ويحفظ صورة لها في ثلاث لحظات، وتُجمع صور كل مجموعة في لوحات. أرسل التقرير واللوحات مع وصف المشكلة.'],
      // the widget has its own switch for this
      c: { keep: { ar: 'احتفظ بتركيبات الفحص', vis: function () { return false; } } }
    },
    cleanup: {
      sec: 'util.layers', need: 'layers', preview: 'ui', action: true,
      icon: '<path d="M4 20l7-7"/><path d="M11 13l6-9 3 2-6 9z"/><path d="M3 21h7" opacity=".5"/>',
      name: ['Clean Up', 'تنظيف الطبقة'],
      kw: ['clean up remove all rigs reset effects strip', 'تنظيف حذف كل التأثيرات اعادة ضبط'],
      desc: ['Removes every SaaSFlow rig from the selected layers, with the layers the rigs made, and leaves your own effects alone.', 'يحذف كل أدوات SaaSFlow من الطبقات المحددة مع الطبقات التي أنشأتها، ويترك تأثيراتك الأخرى كما هي.'],
      runLabel: ['Remove all SaaSFlow rigs', 'احذف كل أدوات SaaSFlow'],
      c: {}
    }
  });

  // ------------------------------------------------------------------ self check: every tool, one at a time
  // The panel drives the check (SaaSFlow.check): start, one call per tool, a contact sheet per group, finish.
  // After Effects is busy only while a tool is being tested, the bar moves between tools and Stop works.
  var CORE = ['plain', 'reflection', 'waterReflect', 'castShadow', 'longShadow', 'outline', 'liquidGlass', 'lightRays', 'proGradient', 'glow', 'gridBuilder'];
  var CK = SF.chk = SF.chk || { scope: 'all', size: 'comp', running: false, stop: false, done: 0, total: 0, cur: null, t0: 0, t1: 0, lines: [], results: [],
    run: null, dir: '', report: '', sheets: [], viewer: false, sheetN: 0, stopped: false };
  var TX2 = {
    what: ['What to check', 'ماذا تفحص'],
    all: ['Every tool', 'كل الأدوات'],
    core: ['Quick: the 11 looks that follow a layer', 'سريع: 11 أداة تتبع الطبقة'],
    size: ['Test comp size', 'مقاس تركيبات الفحص'],
    full: ['As your comp', 'مثل تركيبتك'],
    half: ['Half (faster)', 'النصف (أسرع)'],
    keep: ['Keep the test comps', 'احتفظ بتركيبات الفحص'],
    run: ['Run Check', 'ابدأ الفحص'],
    stop: ['Stop', 'إيقاف'],
    stopping: ['Stopping after this tool…', 'سيتوقف بعد هذه الأداة…'],
    left: ['left', 'متبقٍ'],
    min: ['min', 'د'],
    sheets: ['Making the contact sheets…', 'تجهيز لوحات الصور…'],
    busy: ['While a tool is being tested After Effects is busy for a moment; the bar moves on between tools. Your comps are not touched.', 'أثناء فحص كل أداة ينشغل أفتر إفكتس لحظة، ويتقدم الشريط بين الأدوات. تركيباتك لا تُلمس.'],
    idle: ['Pick what to check and press Run Check. Test comps go into a SaaSFlow Check bin, and a picture of every tool, contact sheets and report.txt into Documents/SaaSFlow/Check. Every tool takes a while (about 10 to 30 minutes, less at half size).', 'اختر ماذا تفحص واضغط «ابدأ الفحص». تُصنع تركيبات الاختبار في مجلد «SaaSFlow Check» داخل المشروع، وتُحفظ صورة لكل أداة ولوحات الصور وملف report.txt في Documents/SaaSFlow/Check. فحص كل الأدوات يأخذ وقتًا (من 10 إلى 30 دقيقة تقريبًا، وأقل بمقاس النصف).'],
    report: ['Report', 'التقرير'],
    copy: ['Copy report', 'انسخ التقرير'],
    open: ['Open folder', 'افتح المجلد'],
    clean: ['Remove test comps', 'احذف تركيبات الفحص'],
    cleaned: ['Test comps removed: {n}', 'حُذفت تركيبات الفحص: {n}'],
    send: ['Send report.txt and the pictures in the sheets folder (and any tool picture you are asked for) from:', 'أرسل ملف report.txt وصور مجلد sheets (وأي صورة أداة تُطلب منك) من:'],
    copied: ['Report copied', 'نُسخ التقرير'],
    select: ['Select the text and copy it', 'حدّد النص وانسخه'],
    ok: ['ok', 'سليمة'],
    warn: ['warnings', 'تنبيهات'],
    fail: ['failed', 'فشلت'],
    skip: ['skipped', 'متجاوزة'],
    stopped: ['Stopped by you', 'أوقفته أنت']
  };
  var tx2 = function (api, k) { return api.pick(TX2[k]); };
  var EN = function (v) { return Array.isArray(v) ? v[0] : String(v || ''); };
  function catOf(id) { var m = SF.tools.meta[id] || {}; return m.cat || (SF.tools.groupOfSec ? SF.tools.groupOfSec(m.sec) : String(m.sec || '').split('.')[0]); }
  // the tools of a scope, in the catalogue's order, the plain text first (what the others are compared with)
  function scopeList(scope) {
    var TL = SF.tools, ids = scope === 'core' ? CORE.slice(1) : TL.list.filter(function (id) { return id !== 'selfCheck' && (scope === 'all' || 'cat:' + catOf(id) === scope); });
    var out = ids.map(function (id) { var m = TL.meta[id] || {}; return { id: id, need: m.need || 'layers', sec: m.sec || '', cat: scope === 'core' ? 'core' : catOf(id), name: EN(m.name) || id }; });
    out.unshift({ id: 'plain', need: 'text', sec: '', cat: out.length ? out[0].cat : 'core', name: 'Plain text (no tool)' });
    return out;
  }
  function catLabel(api, cat) { var k = 'cat.' + cat, s = api.t(k); return s === k ? cat : s; }
  function mmss(ms) { var s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function counts() {
    var o = { ok: 0, warn: 0, fail: 0, skip: 0 };
    CK.results.forEach(function (r) { var k = r.status === 'error' ? 'fail' : r.status; if (o.hasOwnProperty(k)) { o[k]++; } });
    return o;
  }
  function summary() {
    var c = counts(), by = function (st) { return CK.results.filter(function (r) { return r.status === st || (st === 'fail' && r.status === 'error'); }); };
    var slow = CK.results.slice().sort(function (a, b) { return b.ms - a.ms; }).slice(0, 5);
    var out = ['', 'SUMMARY: ' + CK.results.length + ' of ' + CK.total + ' cases in ' + mmss(CK.t1 - CK.t0) + (CK.stopped ? ' (stopped by the user)' : '') +
      ': ' + c.ok + ' ok, ' + c.warn + ' with warnings, ' + c.fail + ' FAILED, ' + c.skip + ' skipped'];
    if (c.fail) { out.push('FAILED: ' + by('fail').map(function (r) { return r.id; }).join(', ')); }
    if (c.warn) { out.push('WARNINGS: ' + by('warn').map(function (r) { return r.id; }).join(', ')); }
    if (c.skip) { out.push('SKIPPED: ' + by('skip').map(function (r) { return r.id; }).join(', ')); }
    if (slow.length) { out.push('SLOWEST: ' + slow.map(function (r) { return r.id + ' ' + (Math.round(r.ms / 100) / 10) + 's'; }).join(', ')); }
    if (CK.dir) { out.push('pictures: ' + CK.dir + ' (tools: one per tool; sheets: one per group)'); }
    return out;
  }
  function paint() {
    var box = document.querySelector('.chk-box');
    if (!box || !box.__api) { return; }
    var api = box.__api, bar = box.querySelector('.chk-bar i'), txt = box.querySelector('.chk-prog'), btn = box.querySelector('.chk-run');
    if (bar) { bar.style.width = (CK.total ? Math.round(CK.done / CK.total * 100) : 0) + '%'; }
    if (txt) {
      var s = '';
      if (CK.running) {
        var el = Date.now() - CK.t0, per = CK.done ? el / CK.done : 0, left = per * (CK.total - CK.done);
        s = CK.done + ' / ' + CK.total + (CK.cur ? '  ·  ' + CK.cur.name : '') + '  ·  ' + mmss(el) + (CK.done ? '  ·  ~' + Math.max(1, Math.round(left / 60000)) + ' ' + tx2(api, 'min') + ' ' + tx2(api, 'left') : '');
        if (CK.stop) { s += '  ·  ' + tx2(api, 'stopping'); }
        if (CK.sheeting) { s += '  ·  ' + tx2(api, 'sheets'); }
      } else if (CK.total) {
        var c = counts();
        s = CK.done + ' / ' + CK.total + '  ·  ' + mmss(CK.t1 - CK.t0) + '  ·  ✓ ' + c.ok + '  ⚠ ' + c.warn + '  ✗ ' + c.fail + '  ⤼ ' + c.skip + (CK.stopped ? '  ·  ' + tx2(api, 'stopped') : '');
      }
      txt.textContent = s;
    }
    if (btn) {
      btn.innerHTML = api.icon(CK.running ? 'trash' : 'check') + '<span>' + api.esc(tx2(api, CK.running ? 'stop' : 'run')) + '</span>';
      btn.className = 'btn ' + (CK.running ? 'ghost' : 'primary') + ' chk-run';
      btn.disabled = !!(CK.running && CK.stop);
    }
    Array.prototype.forEach.call(box.querySelectorAll('.chk-opt select, .chk-opt button'), function (n) { n.disabled = CK.running; });
  }
  function runCheck(api) {
    if (CK.running) { CK.stop = true; paint(); return; }
    var list = scopeList(CK.scope), keep = api.p().keep !== false;
    CK.running = true; CK.stop = false; CK.stopped = false; CK.done = 0; CK.total = list.length; CK.cur = null; CK.t0 = Date.now(); CK.t1 = 0;
    CK.lines = []; CK.results = []; CK.run = null; CK.dir = ''; CK.report = ''; CK.sheets = []; CK.viewer = false; CK.sheetN = 0; CK.sheeting = false; CK.pend = [];
    api.refresh();
    var call = function (o) { return api.call('check', o).then(function (r) { return r || { ok: false, code: 'error', msg: 'no answer' }; }); };
    call({ op: 'start', scope: CK.scope, count: list.length, size: CK.size, keep: keep, ext: SF.host.extPath ? SF.host.extPath() : '' }).then(function (r) {
      if (!r.ok) { CK.running = false; api.showErr(r); api.refresh(); return null; }
      CK.run = r.run; CK.dir = r.run.dir || ''; CK.lines = (r.lines || []).slice();
      return step(0);
    });
    function step(i) {
      if (CK.stop || i >= list.length) { return finish(); }
      var it = list[i];
      CK.cur = it; paint();
      var body = { op: 'case', run: CK.run, id: it.id, n: i, need: it.need, sec: it.sec, name: it.name };
      if (it.id !== 'plain') { try { body.p = api.payloadOf(it.id); } catch (eP) { body.p = null; } }
      // a text tool in Premiere Pro: the panel draws its pictures first (beside the check's folders, not in them)
      var pre = Promise.resolve();
      if (SF.host.app === 'PPRO' && SF.ppText && SF.ppText.on(it.id) && body.p) {
        pre = SF.ppText.render(api, it.id, body.p, { size: { w: 1920, h: 1080, fps: 30 }, under: String(CK.dir).replace(/[\\/]+[^\\/]*$/, '') + '/text frames',
          name: 'Check ' + it.id, quiet: true }).then(function (x) { Object.keys(x).forEach(function (k) { body.p[k] = x[k]; }); },
          function (e) { body.p.renderErr = String((e && (e.msg || e.code || e.message)) || e); });
      }
      return pre.then(function () { return call(body); }).then(function (r) {
        // a case the check could not finish: its line goes into report.txt at the end
        if (r.ok === false) { r = { status: 'error', lines: ['[' + ('00' + i).slice(-3) + ' ' + it.id + '] ' + it.name + ' | CHECK ERROR ' + (r.code || '') + ' ' + (r.msg || '')], strip: '' }; CK.pend = CK.pend.concat(r.lines); }
        if (r.base && CK.run) { CK.run.base = r.base; }
        if (r.viewer) { CK.viewer = true; }
        CK.lines = CK.lines.concat(r.lines || []);
        CK.results.push({ id: it.id, cat: it.cat, status: r.status || 'error', file: r.strip || '', ms: r.ms || 0 });
        CK.done = i + 1;
        paint();
        var next = list[i + 1];
        if (!next || next.cat !== it.cat || CK.stop) { return sheets(it.cat).then(function () { return step(i + 1); }); }
        return step(i + 1);
      });
    }
    // the group's pictures, twelve to a sheet
    function sheets(cat) {
      var items = CK.results.filter(function (r) { return r.cat === cat && r.file; }), pages = [], j;
      for (j = 0; j < items.length; j += 12) { pages.push(items.slice(j, j + 12)); }
      CK.sheeting = true; paint();
      var title = cat === 'core' ? 'Quick check' : catEn(cat);
      return pages.reduce(function (pr, page, k) {
        return pr.then(function () {
          CK.sheetN++;
          return call({ op: 'sheet', run: CK.run, n: CK.sheetN, title: title + (pages.length > 1 ? ' ' + (k + 1) : ''), items: page.map(function (x) { return { id: x.id, file: x.file }; }) })
            .then(function (r) { if (r.ok && r.file) { CK.sheets.push(r.file); } });
        });
      }, Promise.resolve()).then(function () { CK.sheeting = false; });
    }
    function finish() {
      CK.t1 = Date.now(); CK.stopped = CK.stop && CK.done < CK.total;
      var sum = summary();
      CK.report = CK.lines.concat(sum).join('\n');
      // report.txt already holds every case (written as they ran): the summary goes at its end
      return call({ op: 'finish', run: CK.run, lines: CK.pend.concat(sum), viewer: CK.viewer }).then(function (r) {
        // whether the comp you had open is as it was
        if (r && r.guard) { CK.report += '\n' + r.guard; }
        CK.running = false; CK.stop = false; CK.cur = null;
        api.toast('ok', api.t('check.done'));
        api.refresh();
      });
    }
  }
  function catEn(cat) {
    var k = 'cat.' + cat, en = { text: 'Text', animate: 'Animate', quick: 'Quick FX', camera: 'Camera', transitions: 'Transitions', look: 'Looks', grid: 'Grids', ui: 'UI',
      gen: 'Generate', data: 'Data', keys: 'Keyframes', track: 'Tracking', audio: 'Audio', '3d': '3D', util: 'Utilities' };
    return en[cat] || k;
  }
  SF.widgets = SF.widgets || {};
  SF.widgets.checkReport = function (api) {
    var el = api.el, TL = SF.tools, box = el('div', { class: 'chk-box' });
    box.__api = api;
    // options
    var sel = el('select', { class: 'layer-in chk-scope', 'aria-label': tx2(api, 'what') });
    var opt = function (v, label) { var o = el('option', { value: v, text: label }); if (CK.scope === v) { o.selected = true; } sel.appendChild(o); };
    opt('all', tx2(api, 'all') + ' (' + (scopeList('all').length - 1) + ')');
    opt('core', tx2(api, 'core'));
    TL.cats.forEach(function (cat) { var n = scopeList('cat:' + cat).length - 1; if (n > 0) { opt('cat:' + cat, catLabel(api, cat) + ' (' + n + ')'); } });
    sel.value = CK.scope;
    sel.addEventListener('change', function () { CK.scope = sel.value; });
    var seg = el('div', { class: 'seg' });
    [['comp', 'full'], ['half', 'half']].forEach(function (o) {
      seg.appendChild(el('button', { class: CK.size === o[0] ? 'on' : '', text: tx2(api, o[1]), onclick: function () { CK.size = o[0]; Array.prototype.forEach.call(seg.children, function (b, i) { b.className = i === (o[0] === 'comp' ? 0 : 1) ? 'on' : ''; }); } }));
    });
    var keepOn = api.p().keep !== false;
    var sw = el('button', { class: 'switch' + (keepOn ? ' on' : ''), role: 'switch', 'aria-checked': keepOn ? 'true' : 'false' });
    var keep = el('label', { class: 'check', onclick: function (e) {
      e.preventDefault();
      if (CK.running) { return; }
      var v = !(api.p().keep !== false);
      api.set('keep', v);
      sw.className = 'switch' + (v ? ' on' : '');
      sw.setAttribute('aria-checked', v ? 'true' : 'false');
    } }, [sw, el('span', { text: tx2(api, 'keep') })]);
    var runBtn = el('button', { class: 'btn primary chk-run', onclick: function () { runCheck(api); } });
    var g1 = el('div', { class: 'group' }, [
      el('div', { class: 'group-title', text: api.pick(['Check', 'الفحص']) }),
      el('div', { class: 'row inline chk-opt' }, [el('div', { class: 'lbl' }, [el('span', { text: tx2(api, 'what') })]), sel]),
      el('div', { class: 'row chk-opt' }, [el('div', { class: 'lbl' }, [el('span', { text: tx2(api, 'size') })]), seg]),
      el('div', { class: 'row chk-opt' }, [keep]),
      el('div', { class: 'chk-go' }, [runBtn]),
      el('div', { class: 'chk-bar' }, [el('i')]),
      el('div', { class: 'chk-prog', dir: 'ltr' }),
      el('div', { class: 'row-hint', text: tx2(api, CK.running ? 'busy' : 'idle') })
    ]);
    box.appendChild(g1);
    // the report
    var report = CK.report || (CK.running ? CK.lines.join('\n') : (SF.checkReport || ''));
    if (report && !CK.running) {
      var ta = el('textarea', { class: 'text-in check-report', readonly: 'readonly', dir: 'ltr', spellcheck: 'false' });
      ta.value = report;
      var copy = el('button', { class: 'btn ghost', text: tx2(api, 'copy'), onclick: function () {
        ta.focus(); ta.select();
        var done = false;
        try { done = document.execCommand('copy'); } catch (e) { done = false; }
        if (navigator.clipboard && !done) { navigator.clipboard.writeText(report).then(function () {}, function () {}); done = true; }
        api.toast(done ? 'ok' : 'warn', tx2(api, done ? 'copied' : 'select'));
      } });
      var acts = [copy];
      if (CK.dir) { acts.push(el('button', { class: 'btn ghost', text: tx2(api, 'open'), onclick: function () { api.call('check', { op: 'reveal', dir: CK.dir }); } })); }
      acts.push(el('button', { class: 'btn ghost', text: tx2(api, 'clean'), onclick: function () {
        api.call('check', { op: 'clean' }).then(function (r) { if (r && r.ok) { api.toast('ok', tx2(api, 'cleaned').replace('{n}', r.n || 0)); } else { api.showErr(r); } });
      } }));
      var g2 = el('div', { class: 'group' }, [el('div', { class: 'group-title', text: tx2(api, 'report') }), ta, el('div', { class: 'check-actions' }, acts)]);
      if (CK.dir) { g2.appendChild(el('div', { class: 'row-hint chk-where', dir: 'auto', text: tx2(api, 'send') + ' ' + CK.dir })); }
      box.appendChild(g2);
    }
    setTimeout(paint, 0);
    return box;
  };
  // outside After Effects: a short pretend run, so the page can be seen working
  SF.host.demoCheck = function (p) {
    if (p.op === 'start') { return { ok: true, run: { v: 1, stamp: 'preview', dir: 'Documents/SaaSFlow/Check/preview', bin: 0, W: 1080, H: 1920, fps: 30, keep: true }, lines: ['SaaSFlow self check (preview: run it inside After Effects to measure the tools)'] }; }
    if (p.op === 'case') {
      var st = p.id === 'plain' ? 'ok' : (p.n % 9 === 4 ? 'warn' : 'ok');
      return { ok: true, id: p.id, status: st, ms: 400, strip: '', lines: ['[' + ('00' + p.n).slice(-3) + ' ' + p.id + '] ' + p.name + ' | ' + (p.sec || '') + ' | ' + st.toUpperCase() + ' (preview)'] };
    }
    if (p.op === 'clean') { return { ok: true, n: 0 }; }
    return { ok: true, file: '' };
  };

  // ------------------------------------------------------------------ effect stack editor
  var TX = {
    title: ['Effects on', 'التأثيرات على'],
    none: ['Select a layer with effects.', 'حدّد طبقة عليها تأثيرات.'],
    empty: ['This layer has no effects yet.', 'هذه الطبقة ما عليها تأثيرات.'],
    rule: ['Top works first. Each effect sees the layer plus everything above it.', 'الأعلى يُطبّق أولًا، وكل تأثير يرى الطبقة وكل ما فوقه.'],
    auto: ['Auto order', 'ترتيب تلقائي'],
    autoHint: ['Colour and texture first, then glass and light, glows, and shadows and reflections last.', 'الألوان والخامات أولًا، ثم الزجاج والإضاءة، ثم التوهج، وأخيرًا الظلال والانعكاسات.'],
    fx: ['effects', 'تأثيرات'],
    one: ['effect', 'تأثير'],
    off: ['off', 'متوقف'],
    up: ['Move up', 'للأعلى'],
    down: ['Move down', 'للأسفل'],
    reload: ['Read again', 'تحديث'],
    multi: ['Other selected layers follow the order of the SaaSFlow rigs.', 'الطبقات المحددة الأخرى تأخذ نفس ترتيب أدوات SaaSFlow.']
  };
  function selSig(api) { return (api.sel() || []).map(function (s) { return s.i + ':' + (s.rigs || []).join('+'); }).join(','); }

  SF.widgets = SF.widgets || {};
  SF.widgets.stack = function (api) {
    var tx = function (k) { return api.pick(TX[k]); }, el = api.el, TL = SF.tools;
    var box = el('div', { class: 'group stack-ed' });
    var head = el('div', { class: 'group-title' }), list = el('div', { class: 'stack-list' }), foot = el('div', { class: 'stack-foot' });
    var state = { blocks: [], auto: [], layer: '', sig: null, busy: false, timer: 0, drag: -1 };
    box.appendChild(head); box.appendChild(list); box.appendChild(foot);

    function nameOf(b) {
      var m = b.rig && TL.meta[b.rig];
      return m && m.name ? api.pick(m.name) : b.title;
    }
    function render() {
      head.innerHTML = '';
      head.appendChild(el('span', { text: state.layer ? tx('title') + ' ' : tx('title') }));
      if (state.layer) { head.appendChild(el('b', { class: 'stack-layer', text: state.layer })); }
      head.appendChild(el('span', { class: 'sp' }));
      head.appendChild(el('button', { class: 'icon-btn mini', title: tx('reload'), 'aria-label': tx('reload'), html: api.icon('reset'), onclick: load }));
      list.innerHTML = '';
      if (state.err) { list.appendChild(el('div', { class: 'stack-empty', text: tx('none') })); }
      else if (!state.blocks.length) { list.appendChild(el('div', { class: 'stack-empty', text: tx('empty') })); }
      state.blocks.forEach(function (b, i) {
        var rigMeta = b.rig && TL.meta[b.rig];
        var row = el('div', { class: 'stack-row' + (b.rig ? ' rig' : '') + (b.on ? '' : ' off'), draggable: 'true', 'data-i': String(i) }, [
          el('span', { class: 'grip', html: api.icon('grip') }),
          el('span', { class: 'num', text: String(i + 1) }),
          el('span', { class: 'ic', html: api.icon(rigMeta ? b.rig : 'sliders') }),
          el('span', { class: 'nm' }, [
            el('span', { class: 't', text: nameOf(b) }),
            el('span', { class: 's', text: (b.rig ? 'SaaSFlow · ' : '') + b.n + ' ' + (b.n === 1 ? tx('one') : tx('fx')) + (b.on ? '' : ' · ' + tx('off')) })
          ]),
          el('button', { class: 'icon-btn mini', title: tx('up'), 'aria-label': tx('up'), html: api.icon('up'), disabled: i === 0 ? 'disabled' : null, onclick: function () { move(i, i - 1); } }),
          el('button', { class: 'icon-btn mini', title: tx('down'), 'aria-label': tx('down'), html: api.icon('down'), disabled: i === state.blocks.length - 1 ? 'disabled' : null, onclick: function () { move(i, i + 1); } })
        ]);
        row.addEventListener('dragstart', function (e) { state.drag = i; row.classList.add('dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); } catch (eD) {} });
        row.addEventListener('dragend', function () { state.drag = -1; row.classList.remove('dragging'); clearMarks(); });
        row.addEventListener('dragover', function (e) {
          if (state.drag < 0) { return; }
          e.preventDefault();
          var r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
          clearMarks(); row.classList.add(after ? 'drop-after' : 'drop-before');
        });
        row.addEventListener('drop', function (e) {
          e.preventDefault();
          var from = state.drag, r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
          clearMarks();
          if (from < 0) { return; }
          var to = i + (after ? 1 : 0);
          if (from < to) { to--; }
          move(from, to);
        });
        list.appendChild(row);
      });
      foot.innerHTML = '';
      var autoBtn = el('button', { class: 'btn soft', html: api.icon('sparkle') + '<span>' + api.esc(tx('auto')) + '</span>', onclick: function () { send({ op: 'auto' }); } });
      if (state.err || !state.blocks.length) { autoBtn.disabled = true; }
      foot.appendChild(autoBtn);
      foot.appendChild(el('div', { class: 'row-hint', text: tx('rule') + ' ' + tx('autoHint') + ((api.sel() || []).length > 1 ? ' ' + tx('multi') : '') }));
    }
    function clearMarks() { Array.prototype.forEach.call(list.querySelectorAll('.drop-before,.drop-after'), function (n) { n.classList.remove('drop-before', 'drop-after'); }); }
    function move(from, to) {
      if (to < 0 || to >= state.blocks.length || from === to) { return; }
      var b = state.blocks.splice(from, 1)[0];
      state.blocks.splice(to, 0, b);
      render();
      // the order goes to After Effects a moment later, so quick moves land as one change
      clearTimeout(state.timer);
      state.timer = setTimeout(function () { send({ op: 'move', order: state.blocks.map(function (x) { return x.key; }) }); }, 260);
    }
    function send(p) {
      clearTimeout(state.timer);
      state.busy = true; box.classList.add('busy');
      api.call('apply', 'effectOrder', JSON.stringify(p)).then(function (r) {
        state.busy = false; box.classList.remove('busy');
        if (r && r.ok) {
          if (p.op === 'auto') { api.toast('ok', api.t(r.msgKey || 'stack.done', r)); }
          api.poll();
        } else { api.showErr(r); }
        load();
      });
    }
    function load() {
      state.sig = selSig(api);
      api.call('query', 'effectOrder', '{}').then(function (r) {
        if (r && r.ok) { state.err = false; state.layer = r.layer || ''; state.blocks = r.blocks || []; state.auto = r.auto || []; }
        else { state.err = true; state.layer = ''; state.blocks = []; }
        render();
      });
    }
    // the selection changes outside the panel: read the stack again (stops once the editor is gone)
    var watch = setInterval(function () {
      if (!document.body.contains(box)) { clearInterval(watch); return; }
      if (!state.busy && state.drag < 0 && selSig(api) !== state.sig) { load(); }
    }, 700);
    render();
    load();
    return box;
  };

  // ------------------------------------------------------------------ outside After Effects: a sample stack that really moves
  var DEMO_FX = [
    { key: 'rig:shadow', rig: 'shadow', title: 'Shadow', n: 2, rank: 60, on: true },
    { key: 'rig:glow', rig: 'glow', title: 'Glow', n: 3, rank: 50, on: true },
    { key: 'fx:6', rig: '', title: 'Gaussian Blur', n: 1, rank: 45, on: true },
    { key: 'rig:gradient', rig: 'gradient', title: 'Gradient', n: 2, rank: 20, on: true }
  ];
  function demoAuto() { return DEMO_FX.slice().sort(function (a, b) { return a.rank - b.rank; }).map(function (b) { return b.key; }); }
  SF.host.demoQ.effectOrder = function (p, demo) {
    return { ok: true, n: DEMO_FX.length, layer: demo.sel[0] ? demo.sel[0].n : 'Headline', blocks: DEMO_FX, auto: demoAuto() };
  };
  SF.host.demoA = SF.host.demoA || {};
  SF.host.demoA.effectOrder = function (p) {
    var keys = p.op === 'auto' || !(p.order instanceof Array) ? demoAuto() : p.order;
    var before = DEMO_FX.map(function (b) { return b.key; }).join(), byKey = {};
    DEMO_FX.forEach(function (b) { byKey[b.key] = b; });
    var next = keys.map(function (k) { return byKey[k]; }).filter(Boolean);
    DEMO_FX.forEach(function (b) { if (next.indexOf(b) < 0) { next.push(b); } });
    DEMO_FX.length = 0; Array.prototype.push.apply(DEMO_FX, next);
    var moved = DEMO_FX.map(function (b) { return b.key; }).join() !== before;
    return { ok: true, n: moved ? 1 : 0, msgKey: moved ? 'stack.done' : 'stack.same' };
  };
})();
