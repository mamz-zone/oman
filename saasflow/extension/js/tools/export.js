/* SaaSFlow panel - Export (2.0): templates for Premiere Pro, master controls, quick renders, frames,
 * social versions and saved looks */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools;
  function ps(en, ar, p) { return { n: [en, ar], p: p }; }
  var WHERE = ['الحفظ في', ['بجانب المشروع', 'المستندات', 'اسألني كل مرة']];
  var NAMES = { id: 'names', type: 'dd', label: ['Control Names', 'أسماء عناصر التحكم'], def: 'auto',
    items: [['auto', 'Panel Language', 'لغة اللوحة'], ['en', 'English', 'الإنجليزية'], ['ar', 'Arabic', 'العربية']],
    hint: ['The names the controls get in Essential Graphics and in Premiere Pro.', 'الأسماء التي تظهر بها عناصر التحكم في Essential Graphics وفي بريمير.'] };

  // the names every tool's controls get in Essential Graphics, in the language asked for; controls marked
  // egp: false (internal ones) stay out
  function egpNames(api, mode) {
    var ar = mode === 'ar' || (mode !== 'en' && api.lang() === 'ar'), lbl = {}, skip = {};
    TL.list.forEach(function (id) {
      var m = TL.meta[id], d = (window.SF_DEFS || {})[id];
      if (!m || !d || d.action) { return; }
      var c = {}, sk = [];
      TL.controlsOf(id).forEach(function (x) {
        if (!x.host) { return; }
        if (x.m && x.m.egp === false) { sk.push(x.id); return; }
        c[x.id] = ar ? x.ar : x.en;
      });
      lbl[id] = { t: m.name[ar ? 1 : 0], c: c };
      if (sk.length) { skip[id] = sk; }
    });
    return { lbl: lbl, skip: skip, words: ar ? { fill: 'تعبئة', stroke: 'حد' } : { fill: 'Fill', stroke: 'Stroke' } };
  }
  var EGP_C = { texts: 'النصوص', rigs: 'عناصر تحكم SaaSFlow', colors: 'ألوان الأشكال' };
  function merge(a, b) { var o = {}, k; for (k in a) { o[k] = a[k]; } for (k in b) { o[k] = b[k]; } return o; }

  SF.tools.add({
    mogrtExport: {
      sec: 'util.export', need: 'comp', preview: 'mogrt', action: true,
      icon: '<rect x="3" y="4" width="12" height="16" rx="2"/><path d="M6.5 9h5M6.5 12h5M6.5 15h3" opacity=".6"/><path d="M13 12h8M18 9l3 3-3 3"/>',
      name: ['Export to Premiere', 'تصدير إلى بريمير'],
      kw: ['mogrt premiere pro motion graphics template essential graphics export responsive', 'موجرت بريمير قالب تصدير جرافيك أساسي بريمير برو'],
      desc: ['Saves the comp as a Motion Graphics template (.mogrt) for Premiere Pro, with every text and SaaSFlow control editable there under clear names. Protected intro and outro keep their timing when the clip is stretched.',
        'يحفظ التركيبة كقالب موشن جرافيك (‎.mogrt) لبريمير برو، وكل النصوص وعناصر تحكم SaaSFlow قابلة للتعديل هناك بأسماء واضحة. حماية البداية والنهاية تُبقي توقيتهما عند مدّ الكليب.'],
      runLabel: ['Export .mogrt', 'صدّر القالب'],
      c: merge(EGP_C, {
        scope: ['الطبقات', ['كل التركيبة', 'الطبقات المحددة']],
        protect: { ar: 'حماية البداية والنهاية', hint: ['Seconds at each end that keep their speed in Premiere when the clip is made longer or shorter (0 = off).', 'ثوانٍ في كل طرف تحتفظ بسرعتها في بريمير عند إطالة الكليب أو تقصيره (0 = بدون).'] },
        where: ['الحفظ في', ['مجلد قوالب بريمير', 'المستندات', 'اسألني كل مرة']],
        reveal: 'أظهر الملف'
      }),
      extras: [{ id: 'name', type: 'text', label: ['Template Name', 'اسم القالب'], def: '', hint: ['Empty: the comp’s name.', 'فارغ: اسم التركيبة.'] }, NAMES],
      presets: [ps('Titles only', 'النصوص فقط', { texts: true, rigs: false, colors: false }),
        ps('Everything', 'كل شيء', { texts: true, rigs: true, colors: true }),
        ps('Stretchable', 'قابل للمدّ', { protect: 1 })],
      prepare: function (api) { return egpNames(api, api.p().names); }
    },
    masterControls: {
      sec: 'util.export', need: 'layers', preview: 'master', action: true,
      icon: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2" opacity=".55"/><rect x="3" y="13" width="8" height="8" rx="2" opacity=".55"/><rect x="13" y="13" width="8" height="8" rx="2" opacity=".55"/><path d="M5.5 7h3" />',
      name: ['Master Controls', 'التحكم الرئيسي'],
      kw: ['master properties essential properties precomp template copies lower thirds', 'خصائص رئيسية تجميع قالب نسخ شريط اسم'],
      desc: ['Turns the selected layers into a template comp. Its texts and SaaSFlow controls show on every copy as Essential Properties, so each copy has its own text and colors: ten lower thirds from one comp.',
        'يحوّل الطبقات المحددة إلى تركيبة قالب. نصوصها وعناصر تحكم SaaSFlow تظهر على كل نسخة كخصائص أساسية، فلكل نسخة نصها وألوانها: عشرة أشرطة أسماء من تركيبة واحدة.'],
      runLabel: ['Make Template', 'اصنع القالب'],
      c: merge(EGP_C, { copies: 'عدد النسخ', gap: { ar: 'المسافة بين النسخ', vis: function (p) { return Number(p.copies) > 1; } }, open: 'افتح لوحة Essential Graphics' }),
      extras: [{ id: 'name', type: 'text', label: ['Template Comp Name', 'اسم تركيبة القالب'], def: '', hint: ['Empty: the layer’s name.', 'فارغ: اسم الطبقة.'] }, NAMES],
      presets: [ps('One template', 'قالب واحد', { copies: 1 }), ps('Lower thirds x5', '٥ أشرطة أسماء', { copies: 5, gap: 140 }), ps('Cards x3', '٣ بطاقات', { copies: 3, gap: 0 })],
      prepare: function (api) { return egpNames(api, api.p().names); }
    },
    quickRender: {
      sec: 'util.export', need: 'comp', preview: 'render', action: true,
      icon: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 8.5v5l4-2.5z"/><path d="M7 21h10M12 17v4" opacity=".55"/>',
      name: ['Quick Render', 'رندر سريع'],
      kw: ['render export mp4 h264 prores alpha png sequence media encoder output', 'رندر تصدير فيديو mp4 شفافية صور ميديا انكودر اخراج'],
      desc: ['Renders the comp in one click: MP4, video with alpha, PNG frames, lossless or audio only. Other items in the render queue wait for their turn.',
        'يرندر التركيبة بضغطة: MP4 أو فيديو بشفافية أو صور PNG أو بدون فقد أو صوت فقط. باقي عناصر قائمة الرندر تنتظر دورها.'],
      runLabel: ['Render', 'ابدأ الرندر'],
      c: {
        format: ['الصيغة', ['MP4 (H.264)', 'فيديو بشفافية', 'سلسلة صور PNG', 'بدون فقد', 'صوت فقط']],
        range: ['المدى', ['منطقة العمل', 'كل التركيبة']],
        quality: ['الجودة', ['أفضل جودة', 'مسودة (أسرع)']],
        go: ['بعدها', ['رندر الآن', 'أرسل إلى Media Encoder', 'أضف للقائمة فقط']],
        where: WHERE, reveal: 'أظهر الملف'
      },
      presets: [ps('Social MP4', 'MP4 للسوشال', { format: 'mp4', quality: 'best', go: 'now' }),
        ps('Overlay with alpha', 'طبقة بشفافية', { format: 'alpha', go: 'now' }),
        ps('PNG frames', 'صور PNG', { format: 'png', go: 'now' }),
        ps('Fast draft', 'مسودة سريعة', { format: 'mp4', quality: 'draft', go: 'now' }),
        ps('Media Encoder', 'ميديا انكودر', { format: 'mp4', go: 'ame' })]
    },
    saveFrame: {
      sec: 'util.export', need: 'comp', preview: 'frames', action: true,
      icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3 2.5 3-3 5 4.5" opacity=".6"/>',
      name: ['Save Frame', 'حفظ لقطة'],
      kw: ['save frame png still snapshot thumbnail storyboard markers', 'حفظ لقطة صورة png مصغرة ستوري بورد علامات'],
      desc: ['Saves the frame under the playhead as a PNG, or one at every comp marker, or one every few seconds: thumbnails, storyboards and stills for the client.',
        'يحفظ اللقطة عند مؤشر الوقت كصورة PNG، أو صورة عند كل علامة، أو كل بضع ثوانٍ: صور مصغرة وستوري بورد ولقطات للعميل.'],
      runLabel: ['Save PNG', 'احفظ PNG'],
      c: { when: ['اللقطات', ['عند مؤشر الوقت', 'عند كل علامة في التركيبة', 'كل بضع ثوانٍ']], step: { ar: 'كل', vis: function (p) { return p.when === 'step'; } }, where: WHERE, reveal: 'أظهر الملف' },
      presets: [ps('This frame', 'هذه اللقطة', { when: 'now' }), ps('Storyboard', 'ستوري بورد', { when: 'markers' }), ps('Every second', 'كل ثانية', { when: 'step', step: 1 })]
    },
    socialSizes: {
      sec: 'util.export', need: 'comp', preview: 'social', action: true,
      icon: '<rect x="2.5" y="6" width="11" height="7" rx="1.5"/><rect x="15" y="3" width="6.5" height="11" rx="1.5" opacity=".7"/><rect x="7" y="15" width="6" height="6" rx="1.5" opacity=".5"/>',
      name: ['Social Versions', 'مقاسات السوشال'],
      kw: ['social sizes vertical 9:16 square 1:1 4:5 reels stories tiktok youtube resize aspect', 'مقاسات سوشال عمودي مربع ريلز ستوري تيك توك يوتيوب تغيير مقاس'],
      desc: ['Makes vertical, portrait, square and wide versions of the comp. Each holds the comp, fitted or cropped, over a blurred copy or a color. Edit the comp and every version follows.',
        'يصنع نسخًا عمودية وطولية ومربعة وعرضية من التركيبة. كل نسخة تحمل التركيبة، كاملة أو مقصوصة، فوق نسخة مموهة أو لون. عدّل التركيبة وتتبعها كل النسخ.'],
      runLabel: ['Make Versions', 'اصنع النسخ'],
      c: {
        v916: 'عمودي 9:16 (ستوري وريلز)', v45: 'طولي 4:5 (منشور)', v11: 'مربع 1:1', v169: 'عرضي 16:9 (يوتيوب)',
        res: ['المقاس', ['1080', '720', '2160 (4K)']], fit: ['التأطير', ['احتواء كامل', 'ملء مع قص']],
        bg: ['الخلفية', ['نسخة مموهة', 'لون', 'شفافة']],
        color: { ar: 'لون الخلفية', vis: function (p) { return p.bg === 'color'; } },
        blur: { ar: 'تمويه الخلفية', vis: function (p) { return !p.bg || p.bg === 'blur'; } },
        dim: { ar: 'تعتيم الخلفية', vis: function (p) { return !p.bg || p.bg === 'blur'; } },
        queue: 'أضفها لقائمة الرندر'
      },
      presets: [ps('Stories & Reels', 'ستوري وريلز', { v916: true, v45: false, v11: false, v169: false }),
        ps('Feed posts', 'منشورات', { v916: false, v45: true, v11: true, v169: false }),
        ps('Every size', 'كل المقاسات', { v916: true, v45: true, v11: true, v169: true })]
    },
    lookLibrary: {
      sec: 'util.export', need: 'layers', preview: 'looks', action: true, widget: 'looks',
      icon: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8-4.3-4.1 5.9-.9z"/>',
      name: ['My Looks', 'ستايلاتي'],
      kw: ['looks styles presets save library reuse favourites projects', 'ستايلات انماط حفظ مكتبة مفضلة مشاريع'],
      desc: ['Saves every SaaSFlow look and animation on a layer, with its settings, as one named style. Put it on any layer, in any project.',
        'يحفظ كل تأثيرات وحركات SaaSFlow على الطبقة بإعداداتها كستايل باسم واحد، تضعه على أي طبقة في أي مشروع.'],
      runLabel: ['Apply Look', 'طبّق الستايل'],
      c: {},
      prepare: function (api) {
        if (!LK.sel) { api.toast('warn', api.pick(TX.pickFirst)); return false; }
        return { file: LK.sel };
      }
    }
  });

  // ------------------------------------------------------------------ My Looks: the list and saving
  var TX = {
    title: ['Saved looks', 'الستايلات المحفوظة'],
    save: ['Save look', 'احفظ الستايل'],
    replace: ['Replace it?', 'استبدله؟'],
    namePh: ['Name of the look', 'اسم الستايل'],
    defName: ['My Look {n}', 'ستايلي {n}'],
    from: ['On the selected layer:', 'على الطبقة المحددة:'],
    nothing: ['Select a layer that uses SaaSFlow tools to save its look.', 'حدّد طبقة عليها أدوات SaaSFlow لحفظ ستايلها.'],
    empty: ['No looks yet. Style a layer with SaaSFlow tools, then save it here.', 'لا توجد ستايلات بعد. نسّق طبقة بأدوات SaaSFlow ثم احفظها هنا.'],
    saved: ['Saved “{name}”.', 'تم حفظ «{name}».'],
    del: ['Delete', 'حذف'],
    delSure: ['Click again to delete', 'اضغط مرة أخرى للحذف'],
    tools: ['tools', 'أدوات'],
    pickFirst: ['Pick a look from the list first.', 'اختر ستايل من القائمة أولًا.'],
    dbl: ['Double-click a look to apply it.', 'انقر مرتين على الستايل لتطبيقه.'],
    reload: ['Read again', 'تحديث']
  };
  var LK = SF.looks = { sel: null, list: [], selRigs: [], dir: '' };
  function sigOf(api) { return (api.sel() || []).map(function (s) { return s.i + ':' + (s.rigs || []).join('+'); }).join(','); }

  SF.widgets = SF.widgets || {};
  SF.widgets.looks = function (api) {
    var el = api.el, tx = function (k, o) { var s = api.pick(TX[k]); if (o) { Object.keys(o).forEach(function (n) { s = s.replace('{' + n + '}', o[n]); }); } return s; };
    var box = el('div', { class: 'group looks' });
    var head = el('div', { class: 'group-title' });
    var name = el('input', { class: 'text-in', type: 'text', placeholder: tx('namePh'), dir: 'auto', spellcheck: 'false' });
    var saveBtn = el('button', { class: 'btn small look-save' });
    var rigs = el('div', { class: 'look-rigs' });
    var list = el('div', { class: 'look-list' });
    var foot = el('div', { class: 'snd-note look-foot' });
    var state = { sig: null, armed: '', armTimer: 0, del: '', delTimer: 0 };
    box.appendChild(head);
    box.appendChild(el('div', { class: 'look-new' }, [name, saveBtn]));
    box.appendChild(rigs);
    box.appendChild(list);
    box.appendChild(foot);

    function chip(id) {
      var m = TL.meta[id];
      return el('span', { class: 'look-chip', title: m ? api.pick(m.name) : id, html: api.icon(id) || api.icon('sparkle') });
    }
    function render() {
      head.innerHTML = '';
      head.appendChild(el('span', { text: tx('title') }));
      head.appendChild(el('span', { class: 'sp' }));
      head.appendChild(el('button', { class: 'icon-btn mini', title: tx('reload'), 'aria-label': tx('reload'), html: api.icon('reset'), onclick: load }));
      var can = LK.selRigs.length > 0;
      saveBtn.textContent = state.armed ? tx('replace') : tx('save');
      saveBtn.classList.toggle('warn', !!state.armed);
      saveBtn.disabled = !can;
      rigs.innerHTML = '';
      if (can) {
        rigs.appendChild(el('span', { class: 'lbl-s', text: tx('from') }));
        LK.selRigs.forEach(function (id) { rigs.appendChild(chip(id)); });
      } else { rigs.appendChild(el('span', { class: 'lbl-s', text: tx('nothing') })); }
      list.innerHTML = '';
      if (!LK.list.length) { list.appendChild(el('div', { class: 'stack-empty', text: tx('empty') })); }
      LK.list.forEach(function (L) {
        var on = LK.sel === L.file, sure = state.del === L.file;
        var del = el('button', { class: 'icon-btn mini look-del' + (sure ? ' sure' : ''), title: sure ? tx('delSure') : tx('del'), 'aria-label': tx('del'), html: api.icon('trash') });
        del.addEventListener('click', function (e) { e.stopPropagation(); remove(L); });
        var chips = el('div', { class: 'look-chips' });
        L.rigs.slice(0, 6).forEach(function (id) { chips.appendChild(chip(id)); });
        if (L.rigs.length > 6) { chips.appendChild(el('span', { class: 'look-more', text: '+' + (L.rigs.length - 6) })); }
        var row = el('div', { class: 'look-row' + (on ? ' on' : ''), role: 'button', tabindex: '0', title: tx('dbl') }, [
          el('div', { class: 'look-txt' }, [el('div', { class: 'nm', text: L.name }), el('div', { class: 'st', text: L.rigs.length + ' ' + tx('tools') })]),
          chips, del]);
        row.addEventListener('click', function () { LK.sel = L.file; render(); });
        row.addEventListener('dblclick', function () { LK.sel = L.file; render(); api.apply(); });
        row.addEventListener('keydown', function (e) { if (e.key === 'Enter') { LK.sel = L.file; render(); api.apply(); } });
        list.appendChild(row);
      });
      foot.textContent = LK.dir || '';
      foot.title = LK.dir || '';
    }
    function load() {
      api.call('query', 'lookLibrary', { op: 'list' }).then(function (r) {
        if (!r || !r.ok) { if (r && r.code !== 'noComp') { api.showErr(r); } return; }
        LK.list = r.looks || []; LK.selRigs = r.sel || []; LK.dir = r.dir || '';
        if (LK.sel && !LK.list.some(function (L) { return L.file === LK.sel; })) { LK.sel = null; }
        if (!LK.sel && LK.list.length) { LK.sel = LK.list[0].file; }
        render();
      });
    }
    function save() {
      var nm = name.value.replace(/^\s+|\s+$/g, '') || tx('defName', { n: LK.list.length + 1 });
      var force = state.armed === nm;
      api.call('query', 'lookLibrary', { op: 'save', name: nm, force: force }).then(function (r) {
        if (r && r.code === 'lookExists') {
          state.armed = nm; clearTimeout(state.armTimer);
          state.armTimer = setTimeout(function () { state.armed = ''; render(); }, 4000);
          render();
          return;
        }
        state.armed = '';
        if (!r || !r.ok) { api.showErr(r); return; }
        api.toast('ok', tx('saved', { name: r.name }));
        name.value = '';
        LK.sel = r.file || LK.sel;
        load();
      });
    }
    function remove(L) {
      if (state.del !== L.file) {
        state.del = L.file; clearTimeout(state.delTimer);
        state.delTimer = setTimeout(function () { state.del = ''; render(); }, 3000);
        render();
        return;
      }
      state.del = '';
      api.call('query', 'lookLibrary', { op: 'delete', file: L.file }).then(function (r) {
        if (!r || !r.ok) { api.showErr(r); }
        if (LK.sel === L.file) { LK.sel = null; }
        load();
      });
    }
    saveBtn.addEventListener('click', save);
    name.addEventListener('keydown', function (e) { if (e.key === 'Enter') { save(); } });
    name.addEventListener('input', function () { if (state.armed) { state.armed = ''; render(); } });
    // the save button follows the selection
    var timer = setInterval(function () {
      if (!document.body.contains(box)) { clearInterval(timer); return; }
      var s = sigOf(api);
      if (s !== state.sig) { state.sig = s; load(); }
    }, 700);
    state.sig = sigOf(api);
    render();
    load();
    return box;
  };

  // ------------------------------------------------------------------ outside After Effects
  var DOCS = '/Users/you/Documents/SaaSFlow';
  var demoLooks = [
    { name: 'Neon Title', file: DOCS + '/Looks/Neon Title.sflook', rigs: ['glow', 'shadow', 'textAnim'] },
    { name: 'Glass Card', file: DOCS + '/Looks/Glass Card.sflook', rigs: ['glass', 'shadow', 'float'] },
    { name: 'Soft Shadow', file: DOCS + '/Looks/Soft Shadow.sflook', rigs: ['shadow'] }
  ];
  SF.host.demoQ.lookLibrary = function (p, demo) {
    var i;
    if (p.op === 'save') {
      if (!demo.sel.length) { return { ok: false, code: 'noSel' }; }
      var ids = Object.keys(demo.rigs);
      if (!ids.length) { return { ok: false, code: 'noRig' }; }
      var nm = String(p.name || 'My Look').replace(/[\\\/:*?"<>|]+/g, ' ').trim(), file = DOCS + '/Looks/' + nm + '.sflook';
      for (i = 0; i < demoLooks.length; i++) { if (demoLooks[i].file === file) { if (!p.force) { return { ok: false, code: 'lookExists', name: nm }; } demoLooks.splice(i, 1); break; } }
      demoLooks.push({ name: nm, file: file, rigs: ids });
      demoLooks.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
      return { ok: true, name: nm, file: file, n: ids.length };
    }
    if (p.op === 'delete') {
      for (i = 0; i < demoLooks.length; i++) { if (demoLooks[i].file === p.file) { demoLooks.splice(i, 1); return { ok: true }; } }
      return { ok: false, code: 'fileMissing' };
    }
    return { ok: true, looks: demoLooks.slice(), dir: DOCS + '/Looks', sel: demo.sel.length ? Object.keys(demo.rigs) : [] };
  };
  SF.host.demoA.lookLibrary = function (p, demo) {
    var L = demoLooks.filter(function (x) { return x.file === p.file; })[0];
    if (!L) { return { ok: false, code: 'noLook' }; }
    L.rigs.forEach(function (id) { demo.rigs[id] = demo.rigs[id] || {}; });
    return { ok: true, n: demo.sel.length || 1, msgKey: 'export.look', name: L.name };
  };
  var where = function (p, sub) { return p.where === 'proj' ? '/Users/you/Projects/Promo/' + sub : DOCS + '/' + sub; };
  SF.host.demoA.mogrtExport = function (p) {
    var nm = (p.name || 'Promo') + '.mogrt', pr = !p.where || p.where === 'pr';
    if (!p.texts && !p.rigs && !p.colors) { return { ok: false, code: 'egpEmpty' }; }
    return { ok: true, n: (p.texts ? 2 : 0) + (p.rigs ? 9 : 0) + (p.colors ? 3 : 0), msgKey: pr ? 'export.mogrtPr' : 'export.mogrt', name: nm,
      path: pr ? '/Users/you/Library/Application Support/Adobe/Common/Motion Graphics Templates/' + nm : DOCS + '/MOGRT/' + nm };
  };
  SF.host.demoA.masterControls = function (p, demo) {
    if (!demo.sel.length) { return { ok: false, code: 'noSel' }; }
    return { ok: true, n: Math.max(1, Math.round(Number(p.copies) || 1)), msgKey: 'export.master', name: p.name || demo.sel[0].n, count: (p.texts ? 1 : 0) + (p.rigs ? 6 : 0) };
  };
  SF.host.demoA.quickRender = function (p) {
    var ext = { mp4: '.mp4', alpha: '.mov', png: '', lossless: '.mov', audio: '.wav' }[p.format] || '.mp4';
    var key = p.go === 'ame' ? 'export.ame' : (p.go === 'queue' ? 'export.queued' : 'export.rendered');
    return { ok: true, n: 1, msgKey: key, name: 'Promo' + ext, path: where(p, 'Renders') + '/Promo' + ext };
  };
  SF.host.demoA.saveFrame = function (p) {
    var n = p.when === 'markers' ? 4 : (p.when === 'step' ? Math.max(1, Math.floor(10 / Math.max(0.1, Number(p.step) || 1))) : 1);
    return { ok: true, n: n, msgKey: 'export.frames', name: n === 1 ? 'Promo_00042.png' : 'Frames', path: where(p, 'Frames') };
  };
  SF.host.demoA.socialSizes = function (p) {
    var n = ['v916', 'v45', 'v11', 'v169'].filter(function (k) { return p[k] && k !== 'v169'; }).length;
    return n ? { ok: true, n: n, msgKey: 'export.social' } : { ok: false, code: 'noSizes' };
  };
})();
