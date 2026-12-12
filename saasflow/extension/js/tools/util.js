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
      sec: 'util.check', need: 'none', preview: 'ui', action: true, widget: 'checkReport',
      icon: '<path d="M9 3.5h6M10 3.5v5.2L5 18a2 2 0 0 0 1.8 2.9h10.4A2 2 0 0 0 19 18l-5-9.3V3.5"/><path d="M7.5 14h9" opacity=".55"/>',
      name: ['Self Check', 'فحص الأدوات'],
      kw: ['self check test diagnose report debug problem bug after effects', 'فحص اختبار تشخيص تقرير مشكلة خطأ تجربة'],
      desc: ['Tries the looks that follow a layer (reflections, shadows, outline, glass, rays, gradient, glow, grid) on a test comp the size of yours, and lets After Effects measure where each part lands and how much of it shows. Copy the report and send it with your bug report.',
        'يجرّب الأدوات التي تتبع الطبقة (الانعكاسات والظلال والحد والزجاج والأشعة والتدرج والتوهج والشبكة) على تركيبة اختبار بنفس مقاس تركيبتك، ويجعل أفتر إفكتس يقيس موقع كل جزء وكم يظهر منه. انسخ التقرير وأرسله مع وصف المشكلة.'],
      runLabel: ['Run Check', 'ابدأ الفحص'],
      onResult: function (r, api) { if (r && r.report) { SF.checkReport = r.report; api.refresh(); } },
      c: { keep: 'احتفظ بتركيبات الفحص وصورها' }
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

  // ------------------------------------------------------------------ self check report
  if (SF.host && SF.host.demoA) {
    SF.host.demoA.selfCheck = function () { return { ok: true, code: 'applied', n: 1, msgKey: 'check.done', report: 'Preview mode: run the check inside After Effects to measure the tools.' }; };
  }
  SF.widgets = SF.widgets || {};
  SF.widgets.checkReport = function (api) {
    var el = api.el;
    if (!SF.checkReport) {
      return el('div', { class: 'note' }, [el('span', { html: api.icon('info') }), el('span', { text: api.pick(['Press Run Check. Test comps go into a SaaSFlow Check bin (Ctrl+Z removes them) and a picture of each into Documents/SaaSFlow/Check; your comps are not touched.', 'اضغط «ابدأ الفحص». تُصنع تركيبات اختبار في مجلد «SaaSFlow Check» داخل المشروع (Ctrl+Z يحذفها) وصورة لكل حالة في Documents/SaaSFlow/Check، ولا تُلمس تركيباتك.']) })]);
    }
    var ta = el('textarea', { class: 'text-in check-report', readonly: 'readonly', dir: 'ltr', spellcheck: 'false' });
    ta.value = SF.checkReport;
    var copy = el('button', { class: 'btn ghost', text: api.pick(['Copy report', 'انسخ التقرير']), onclick: function () {
      ta.focus(); ta.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      if (navigator.clipboard && !done) { navigator.clipboard.writeText(SF.checkReport).then(function () {}, function () {}); done = true; }
      api.toast(done ? 'ok' : 'warn', api.pick(done ? ['Report copied', 'نُسخ التقرير'] : ['Select the text and copy it', 'حدّد النص وانسخه']));
    } });
    return el('div', { class: 'group' }, [el('div', { class: 'group-title', text: api.pick(['Report', 'التقرير']) }), ta, el('div', { class: 'check-actions' }, [copy])]);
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
