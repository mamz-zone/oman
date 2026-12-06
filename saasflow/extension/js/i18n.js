/* SaaSFlow panel - interface strings (English / Arabic) */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var STR = {
    tagline: ['Motion toolkit for SaaS & UI', 'أدوات موشن للتطبيقات والواجهات'],
    search: ['Search tools…', 'ابحث عن أداة…'],
    all: ['All', 'الكل'],
    'cat.text': ['Text', 'النصوص'],
    'cat.animate': ['Animate', 'الحركة'],
    'cat.transitions': ['Transitions', 'الانتقالات'],
    'cat.interaction': ['Interaction', 'التفاعل'],
    'cat.appearance': ['Appearance', 'المظهر'],
    'cat.quick': ['Quick FX', 'مؤثرات سريعة'],
    'cat.utilities': ['Utilities', 'أدوات مساعدة'],
    'cat.camera': ['Camera', 'الكاميرا'],
    'cat.look': ['Looks', 'المظهر'],
    'cat.grid': ['Grids', 'الشبكات'],
    'cat.ui': ['UI', 'الواجهات'],
    'cat.gen': ['Generate', 'المولّدات'],
    'cat.data': ['Data', 'البيانات'],
    'cat.keys': ['Keyframes', 'الكيفريمات'],
    'cat.track': ['Tracking', 'التتبع'],
    'cat.audio': ['Audio', 'الصوت'],
    'cat.3d': ['3D', 'ثلاثي الأبعاد'],
    'cat.util': ['Utilities', 'أدوات مساعدة'],
    noResults: ['No tools match your search.', 'لا توجد أدوات مطابقة.'],
    noComp: ['No active composition', 'لا توجد تركيبة مفتوحة'],
    connecting: ['Connecting to After Effects…', 'جارٍ الاتصال بأفتر إفكتس…'],
    demo: ['Preview mode (not running inside After Effects)', 'وضع المعاينة (خارج أفتر إفكتس)'],
    selNone: ['nothing selected', 'لا يوجد تحديد'],
    selOne: ['1 layer selected', 'طبقة واحدة محددة'],
    selMany: ['{n} layers selected', 'الطبقات المحددة: {n}'],
    apply: ['Apply', 'تطبيق'],
    applyAgain: ['Apply to selection', 'تطبيق على التحديد'],
    applyEase: ['Apply to keyframes', 'تطبيق على المفاتيح'],
    run: ['Apply', 'تطبيق'],
    applyAnchor: ['Move anchor point', 'نقل نقطة الارتكاز'],
    remove: ['Remove', 'إزالة'],
    reset: ['Reset to defaults', 'استعادة القيم الافتراضية'],
    back: ['Back', 'رجوع'],
    livePreview: ['Live preview', 'معاينة حية'],
    liveLink: ['Live link', 'ربط مباشر'],
    linkedOn: ['Changes update {layer} live', 'التعديلات تُحدّث {layer} مباشرة'],
    linkedOff: ['Not applied to the selection yet', 'لم يُطبَّق على التحديد بعد'],
    enabled: ['On', 'مفعّل'],
    atPlayhead: ['Start at playhead', 'البدء من مؤشر الوقت'],
    settings: ['Settings', 'الإعدادات'],
    timing: ['Timing', 'التوقيت'],
    look: ['Look', 'المظهر'],
    motionBlur: ['Motion blur', 'الموشن بلور'],
    animation: ['Animation', 'الحركة'],
    points: ['Points (drag)', 'النقاط (اسحب)'],
    curve: ['Speed curve', 'منحنى السرعة'],
    position: ['Position', 'الموضع'],
    play: ['Play', 'تشغيل'],
    pause: ['Pause', 'إيقاف مؤقت'],
    restart: ['Restart', 'إعادة'],
    hoverHint: ['Move your mouse over the preview', 'حرّك الفأرة فوق المعاينة'],
    dragHint: ['Drag the points', 'اسحب النقاط'],
    previewText: ['Preview text', 'نص المعاينة'],
    fromLayer: ['from the selected layer', 'من الطبقة المحددة'],
    sampleEn: ['Launch faster', 'Launch faster'],
    sampleAr: ['انطلق أسرع', 'انطلق أسرع'],
    auto: ['Auto', 'تلقائي'],
    applied: ['Applied to {n} layer(s)', 'تم التطبيق (الطبقات: {n})'],
    appliedEase: ['Eased {n} keyframe segment(s)', 'تم التنعيم (المقاطع: {n})'],
    done: ['Done ({n})', 'تم ({n})'],
    appliedAnchor: ['Anchor point moved on {n} layer(s)', 'تم نقل نقطة الارتكاز (الطبقات: {n})'],
    removed: ['Removed from {n} layer(s)', 'تمت الإزالة (الطبقات: {n})'],
    quickApply: ['Apply now to the selection, with your last settings', 'طبّق الآن على التحديد بآخر إعدادات استخدمتها'],
    quickApplied: ['{tool}: applied to {n} layer(s)', '{tool}: تم التطبيق (الطبقات: {n})'],
    'err.noComp': ['Open a composition first.', 'افتح تركيبة (Composition) أولاً.'],
    'err.noSel': ['Select one or more layers first.', 'حدّد طبقة واحدة أو أكثر أولاً.'],
    'err.needText': ['Select a text layer first.', 'حدّد طبقة نص أولاً.'],
    'err.needTwo': ['Select at least two layers.', 'حدّد طبقتين على الأقل.'],
    'err.needShape': ['Select a shape layer first. For text: Layer › Create › Create Shapes from Text.', 'حدّد طبقة شكل (Shape Layer) أولاً. للنص: Layer › Create › Create Shapes from Text.'],
    'err.noRig': ['The selected layers don’t use this tool.', 'الطبقات المحددة لا تستخدم هذه الأداة.'],
    'err.noKeys': ['Select keyframes (or animated properties) first.', 'حدّد مفاتيح الحركة (Keyframes) أولاً.'],
    'err.anchorSkipped': ['Skipped: the anchor point is animated or uses an expression.', 'تم التخطي: نقطة الارتكاز متحركة أو تستخدم تعبيرًا برمجيًا.'],
    'err.noHost': ['SaaSFlow could not load its After Effects script. Restart After Effects and try again.', 'تعذّر تحميل سكربت SaaSFlow داخل أفتر إفكتس. أعد تشغيل البرنامج وحاول مجددًا.'],
    'err.unknownTool': ['This tool is not available in the loaded After Effects script. Restart After Effects.', 'هذه الأداة غير متوفرة في سكربت أفتر إفكتس المحمّل. أعد تشغيل أفتر إفكتس.'],
    'err.error': ['Something went wrong: {msg}', 'حدث خطأ: {msg}'],
    'warn.replacedExpression': ['An existing expression was set aside; it comes back when you remove the effect.', 'تم حفظ التعبير البرمجي السابق، ويعود عند إزالة التأثير.'],
    'warn.anchorSkipped': ['Some layers were skipped (animated anchor point).', 'تم تخطي بعض الطبقات (نقطة ارتكاز متحركة).'],
    'warn.easeFailed': ['Some keyframes could not be eased.', 'تعذّر تنعيم بعض المفاتيح.'],
    hidePreview: ['Hide the preview screen', 'إخفاء شاشة المعاينة'],
    searchAll: ['Search every tool and setting…', 'ابحث في كل الأدوات والإعدادات…'],
    searchBtn: ['Search', 'بحث'],
    searchKeys: ['↑ ↓ move · Enter open · Esc close', '↑ ↓ للتنقل · Enter للفتح · Esc للإغلاق'],
    recent: ['Recent', 'المستخدمة مؤخرًا'],
    none: ['None', 'بدون'],
    allTools: ['All tools', 'كل الأدوات'],
    tools: ['Tools', 'الأدوات'],
    settingsFound: ['Settings', 'الإعدادات'],
    settingIn: ['{tool} · {group}', '{tool} · {group}'],
    showPreview: ['Show the preview screen', 'إظهار شاشة المعاينة'],
    'warn.exprError': ['After Effects reported an expression error: {msg}', 'أفتر إفكتس أبلغ عن خطأ في تعبير برمجي: {msg}'],
    'need.text': ['Works on text layers', 'يعمل على طبقات النص'],
    'need.layers': ['Works on any layer', 'يعمل على أي طبقة'],
    'need.two': ['Select 2 or more layers', 'حدّد طبقتين أو أكثر'],
    'need.shape': ['Works on shape layers', 'يعمل على طبقات الأشكال'],
    'need.keys': ['Select keyframes', 'حدّد المفاتيح'],
    'need.textOrNone': ['Text layer, or nothing to create one', 'طبقة نص، أو بدون تحديد لإنشاء واحدة'],
    'need.none': ['Creates its own layer', 'تنشئ طبقتها الخاصة'],
    'need.comp': ['Works on the open composition', 'تعمل على التركيبة المفتوحة'],
    'need.footage': ['Works on video / footage layers', 'تعمل على طبقات الفيديو'],
    'need.audio': ['Works on layers with audio', 'تعمل على الطبقات التي فيها صوت'],
    'err.needFootage': ['Select a video (footage) layer first.', 'حدّد طبقة فيديو أولاً.'],
    'err.needAudio': ['Select a layer that has audio.', 'حدّد طبقة فيها صوت.'],
    'stack.done': ['Effects reordered', 'تم ترتيب التأثيرات'],
    'stack.same': ['Already in that order', 'التأثيرات مرتبة بالفعل'],
    'err.fxMissing': ['An After Effects effect this tool needs is not installed.', 'تأثير من تأثيرات أفتر إفكتس تحتاجه الأداة غير مثبّت.'],
    'warn.fxMissing': ['Some After Effects effects were not found; the rest was applied.', 'لم يُعثر على بعض تأثيرات أفتر إفكتس، وطُبّق الباقي.'],
    theme: ['Light / dark', 'الوضع الفاتح / الداكن'],
    language: ['العربية', 'English'],
    langShort: ['ع', 'EN'],
    about: ['About', 'حول'],
    aboutText: ['SaaSFlow is free for everyone. Every tool builds an expression rig driven by Effect Controls, so you can keep editing values in After Effects — or here, live.',
      'SaaSFlow مجاني للجميع. كل أداة تبني نظام تعابير برمجية يُتحكم به من Effect Controls، فتستطيع تعديل القيم من أفتر إفكتس أو من هنا مباشرة.'],
    'tip.linked': ['Tip: select a layer that already uses this tool and every change here updates it instantly.', 'نصيحة: حدّد طبقة تستخدم هذه الأداة، وأي تعديل هنا يُحدّثها فورًا.'],
    secondsShort: ['s', 'ث']
  };
  var lang = 'en';
  function t(key, vars) {
    var e = STR[key];
    var s = e ? e[lang === 'ar' ? 1 : 0] : key;
    if (vars) { for (var k in vars) { if (vars.hasOwnProperty(k)) { s = s.split('{' + k + '}').join(vars[k]); } } }
    return s;
  }
  // a {en, ar} pair or [en, ar]
  function pick(v) {
    if (!v) { return ''; }
    if (Array.isArray(v)) { return v[lang === 'ar' ? 1 : 0] || v[0]; }
    if (typeof v === 'object') { return (lang === 'ar' ? v.ar : v.en) || v.en || ''; }
    return String(v);
  }
  // both languages of a key (for search)
  function both(key) { var e = STR[key]; return e ? e.join(' ') : ''; }
  SF.i18n = {
    t: t,
    pick: pick,
    both: both,
    get lang() { return lang; },
    set: function (l) {
      lang = l === 'ar' ? 'ar' : 'en';
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    },
    hasArabic: function (s) { return /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(String(s || '')); }
  };
})();
