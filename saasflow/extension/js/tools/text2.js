/* SaaSFlow panel - Text (2.0): Text Animator Pro, Text Wave, Cinematic Title, Mask Slide and Soft Wipe reveals,
 * Scramble Text, Word Rotator, Text Highlight / Underline / Box, Word Emphasis, Kashida, Harakat, Arabic Digits
 * and Timer */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S, EASE_AR = TL.EASE_AR, MODE_AR = TL.MODE_AR, START = TL.START, PLAYHEAD = TL.PLAYHEAD;
  var has = TL.has;
  var ORDER_AR = ['أمامي', 'عكسي', 'من المنتصف', 'من الأطراف', 'عشوائي'];
  var SPLIT = { id: 'split', type: 'dd', label: ['Animate by', 'التحريك حسب'], def: 'letters', live: true,
    items: [['letters', 'Letters', 'الحروف'], ['words', 'Words', 'الكلمات'], ['lines', 'Lines', 'الأسطر']] };
  var DIR_AR = ['تلقائي (حسب لغة النص)', 'من اليسار لليمين', 'من اليمين لليسار', 'من المنتصف'];
  var AN = { group: 'anim' };
  function A(o, more) { var r = {}, k; for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } } for (k in more) { if (more.hasOwnProperty(k)) { r[k] = more[k]; } } return r; }
  function TIMING_C(o) {
    o = o || {};
    return {
      order: { ar: 'الترتيب', ui: 'chips', items: ORDER_AR, group: 'timing' },
      mode: { ar: 'الوضع', items: MODE_AR, group: 'timing' },
      easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' },
      duration: S('مدة كل وحدة', 0.05, 5, 0.05, 's', { group: 'timing' }),
      stagger: S('التتابع بين الوحدات', 0, o.maxStagger || 0.3, 0.005, 's', { group: 'timing' }),
      start: START
    };
  }
  function merge(a, b) { var r = {}, k; for (k in a) { if (a.hasOwnProperty(k)) { r[k] = a[k]; } } for (k in b) { if (b.hasOwnProperty(k)) { r[k] = b[k]; } } return r; }
  var DECO_T = {
    mode: { ar: 'الوضع', items: MODE_AR, group: 'timing' },
    easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' },
    duration: S('المدة', 0.05, 5, 0.05, 's', { group: 'timing' }),
    start: START
  };

  SF.tools.add({
    // ---------------------------------------------------------------- Text Animator Pro
    textPro: {
      sec: 'text.animators', need: 'text', preview: 'text',
      icon: '<path d="M4 6h10M9 6v12"/><path d="M15 12.5h5M17.5 10v5" opacity=".55"/><path d="M13 19l2.2-2.2M18 19l-1.2-1.2" opacity=".55"/>',
      name: ['Text Animator Pro', 'محرّك النص الاحترافي'],
      kw: ['text animator pro custom per character offset position scale rotation 3d letters opacity blur tracking skew color tint kinetic typography',
        'محرك نص احترافي مخصص لكل حرف إزاحة موضع حجم دوران حروف ثلاثية الأبعاد شفافية ضبابية تباعد ميل لون تلوين تايبوجرافي متحرك'],
      desc: ['Build your own per-unit text animation: offset in X, Y and Z, scale, rotation, real 3D letter flips, opacity, blur, tracking, skew and a color tint or flash, with order, stagger, easing and in/out timing.',
        'اصنع تحريك النص الخاص بك لكل وحدة: إزاحة في X وY وZ، وحجم ودوران، وقلب الحروف ثلاثي الأبعاد فعليًا، وشفافية وضبابية وتباعد وميل، وتلوين أو وميض لوني، مع الترتيب والتتابع والتسارع وتوقيت الدخول والخروج.'],
      extras: [SPLIT, PLAYHEAD],
      c: merge({
        offsetX: S('الإزاحة الأفقية (X)', -1000, 1000, 1, 'px'),
        offsetY: S('الإزاحة العمودية (Y)', -1000, 1000, 1, 'px'),
        offsetZ: S('العمق (Z)', -2000, 2000, 1, 'px', { hint: ['Depth needs 3D letters or a 3D layer with a camera.', 'العمق يحتاج حروف ثلاثية الأبعاد أو طبقة 3D مع كاميرا.'] }),
        scale: S('الحجم', 0, 400, 1, '%', { hint: ['100% = no scale change. 0% grows each unit from nothing.', '100% = بدون تغيير الحجم، و0% تكبر كل وحدة من لا شيء.'] }),
        rotation: S('الدوران', -720, 720, 1, '°'),
        threeD: { ar: 'حروف ثلاثية الأبعاد (3D)', group: 'look', hint: ['Turns on per-character 3D so letters can flip in X and Y. Removing the rig turns it back off.', 'يفعّل الـ 3D لكل حرف حتى تنقلب الحروف في X وY. إزالة الأداة ترجعه كما كان.'] },
        rotateX: S('قلب أفقي (X)', -360, 360, 1, '°', { group: 'look', vis: function (p) { return !!p.threeD; } }),
        rotateY: S('قلب عمودي (Y)', -360, 360, 1, '°', { group: 'look', vis: function (p) { return !!p.threeD; } }),
        opacity: S('الشفافية عند البداية', 0, 100, 1, '%'),
        blur: S('الضبابية', 0, 200, 0.5, 'px', { group: 'look' }),
        tracking: S('التباعد', -200, 400, 1, ''),
        skew: S('الميل', -70, 70, 1, '°', { group: 'look' }),
        colorMode: { ar: 'اللون', ui: 'chips', items: ['بدون', 'يبدأ ملوّن', 'ينتهي ملوّن', 'وميض لوني'], group: 'look' },
        color: { ar: 'لون التلوين', group: 'look', vis: function (p) { return p.colorMode && p.colorMode !== 'off'; } }
      }, TIMING_C()),
      presets: [
        { n: ['Rise & fade', 'صعود وتلاشي'], p: { offsetX: 0, offsetY: 60, offsetZ: 0, scale: 100, rotation: 0, threeD: false, opacity: 0, blur: 6, tracking: 0, skew: 0, colorMode: 'off', easing: 'expo', stagger: 0.04, duration: 0.6 } },
        { n: ['3D flip', 'قلب ثلاثي الأبعاد'], p: { offsetX: 0, offsetY: 0, offsetZ: 0, scale: 100, rotation: 0, threeD: true, rotateX: -90, rotateY: 0, opacity: 0, blur: 0, colorMode: 'off', easing: 'back', stagger: 0.05, duration: 0.7 } },
        { n: ['Spin pop', 'دوران وظهور'], p: { offsetX: 0, offsetY: 0, scale: 0, rotation: -180, threeD: false, opacity: 0, blur: 0, colorMode: 'from', easing: 'back', stagger: 0.03, duration: 0.6 } },
        { n: ['Slanted slide', 'انزلاق مائل'], p: { offsetX: -120, offsetY: 0, scale: 100, rotation: 0, threeD: false, opacity: 0, blur: 10, skew: -35, colorMode: 'off', easing: 'expo', stagger: 0.03, duration: 0.7 } },
        { n: ['Neon flash', 'وميض نيون'], p: { offsetX: 0, offsetY: 30, scale: 120, rotation: 0, threeD: false, opacity: 0, blur: 14, colorMode: 'flash', color: '#f0abfc', easing: 'smooth', stagger: 0.04, duration: 0.8 } },
        { n: ['Fly in from depth', 'طيران من العمق'], p: { offsetX: 0, offsetY: 0, offsetZ: -900, scale: 100, rotation: 0, threeD: true, rotateX: 0, rotateY: 60, opacity: 0, blur: 8, colorMode: 'off', easing: 'expo', stagger: 0.04, duration: 0.9 } },
        { n: ['Wide tracking', 'تباعد واسع'], p: { offsetX: 0, offsetY: 0, scale: 100, rotation: 0, threeD: false, opacity: 0, blur: 20, tracking: 120, colorMode: 'off', order: 'center', easing: 'inout', stagger: 0.02, duration: 1.2 } }
      ]
    },
    // ---------------------------------------------------------------- Text Wave
    textWave: {
      sec: 'text.animators', need: 'text', preview: 'text',
      icon: '<path d="M3 14c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/><path d="M5 8h2M11 6h2M17 8h2" opacity=".55"/>',
      name: ['Text Wave', 'موجة النص'],
      kw: ['text wave loop sine bounce float sway rock pulse shimmer jelly per letter', 'موجة نص تكرار جيبية ارتداد طفو تمايل نبض لمعان حروف'],
      desc: ['A looping wave that runs through the letters: rise and fall, sway sideways, rock, pulse in size and shimmer in opacity. Smooth, bouncy or snappy, with its own speed and spread.',
        'موجة متكررة تمشي بين الحروف: صعود ونزول وتمايل جانبي وتأرجح ونبض في الحجم ولمعان في الشفافية. ناعمة أو مرتدة أو حادة، بسرعتها وانتشارها الخاص.'],
      extras: [SPLIT, PLAYHEAD],
      c: {
        shape: { ar: 'شكل الموجة', ui: 'chips', items: ['ناعمة', 'ارتداد', 'حادة'] },
        waveY: S('الارتفاع', -300, 300, 1, 'px'),
        waveX: S('التمايل الجانبي', -300, 300, 1, 'px'),
        rotation: S('التأرجح', -180, 180, 1, '°'),
        scale: S('النبض في الحجم', -100, 200, 1, '%'),
        fade: S('اللمعان (الشفافية)', 0, 100, 1, '%', { group: 'look' }),
        frequency: S('السرعة', 0, 10, 0.05, 'Hz', { group: 'timing' }),
        spread: S('الانتشار بين الحروف', 0, 360, 1, '°', { group: 'timing' }),
        direction: { ar: 'الاتجاه', items: ['أمامي', 'عكسي'], group: 'timing' },
        ramp: S('دخول وخروج تدريجي', 0, 5, 0.05, 's', { group: 'timing' }),
        start: START
      },
      presets: [
        { n: ['Gentle wave', 'موجة هادئة'], p: { shape: 'smooth', waveY: 18, waveX: 0, rotation: 0, scale: 0, fade: 0, frequency: 1, spread: 30 } },
        { n: ['Bounce', 'ارتداد'], p: { shape: 'bounce', waveY: 30, waveX: 0, rotation: 0, scale: 0, fade: 0, frequency: 1.4, spread: 40 } },
        { n: ['Jelly', 'جيلي'], p: { shape: 'smooth', waveY: 8, waveX: 0, rotation: 8, scale: 14, fade: 0, frequency: 1.6, spread: 50 } },
        { n: ['Shimmer', 'لمعان'], p: { shape: 'smooth', waveY: 0, waveX: 0, rotation: 0, scale: 0, fade: 70, frequency: 1.2, spread: 25 } },
        { n: ['Float', 'طفو'], p: { shape: 'smooth', waveY: 12, waveX: 6, rotation: 4, scale: 0, fade: 0, frequency: 0.5, spread: 70 } },
        { n: ['Glitchy', 'متقطّع'], p: { shape: 'snappy', waveY: 10, waveX: 4, rotation: 0, scale: 0, fade: 30, frequency: 3, spread: 120 } }
      ]
    },
    // ---------------------------------------------------------------- Cinematic Title
    cinematicTitle: {
      sec: 'text.animators', need: 'text', preview: 'text',
      icon: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 12h2M11 12h2M15 12h2"/><path d="M3 8.5h18M3 15.5h18" opacity=".45"/>',
      name: ['Cinematic Title', 'عنوان سينمائي'],
      kw: ['cinematic title trailer movie tracking spread letters drift blur fade slow zoom push', 'عنوان سينمائي تريلر فيلم تباعد حروف انتشار ضبابية تلاشي تقريب بطيء'],
      desc: ['The trailer look: letters drift apart over the whole shot while each one fades through a soft blur, with a slow push-in on the layer.',
        'لمسة التريلر: الحروف تتباعد ببطء على طول اللقطة وكل حرف يظهر ويختفي من خلال ضبابية ناعمة، مع تقريب بطيء على الطبقة.'],
      extras: [SPLIT, PLAYHEAD],
      c: merge({
        blur: S('الضبابية', 0, 200, 0.5, 'px', { group: 'look' }),
        letterScale: S('حجم الحرف عند الظهور', 0, 400, 1, '%', { group: 'look' }),
        trackFrom: S('التباعد في البداية', -200, 600, 1, ''),
        trackTo: S('التباعد في النهاية', -200, 600, 1, ''),
        zoomFrom: S('التقريب في البداية', 10, 400, 1, '%'),
        zoomTo: S('التقريب في النهاية', 10, 400, 1, '%')
      }, TIMING_C()),
      presets: [
        { n: ['Trailer', 'تريلر'], p: { blur: 30, letterScale: 120, trackFrom: 0, trackTo: 40, zoomFrom: 100, zoomTo: 106, order: 'center', mode: 'inout', duration: 1, stagger: 0.05 } },
        { n: ['Collapse', 'تقارب الحروف'], p: { blur: 24, letterScale: 100, trackFrom: 80, trackTo: 0, zoomFrom: 108, zoomTo: 100, order: 'edges', mode: 'in', duration: 1.2, stagger: 0.04 } },
        { n: ['Epic slow', 'ملحمي بطيء'], p: { blur: 60, letterScale: 140, trackFrom: 10, trackTo: 70, zoomFrom: 96, zoomTo: 110, order: 'random', mode: 'inout', duration: 1.6, stagger: 0.06 } }
      ]
    },
    // ---------------------------------------------------------------- Reveals
    textMaskSlide: {
      sec: 'text.reveals', need: 'text', preview: 'text',
      icon: '<rect x="3.5" y="6" width="17" height="9" rx="1.5" stroke-dasharray="2 2"/><path d="M8 18l0-6M12 18l0-8M16 18l0-5"/>',
      name: ['Mask Slide Reveal', 'كشف بالانزلاق من خلف حافة'],
      kw: ['mask slide reveal text up from behind line clip hidden edge cut kinetic', 'كشف انزلاق قناع نص من خلف حافة قص مخفي صعود'],
      desc: ['Letters, words or lines slide in from behind an invisible edge: a mask that hugs the text clips them until they arrive, and they leave the other way.',
        'الحروف أو الكلمات أو الأسطر تنزلق من خلف حافة مخفية: قناع يحيط بالنص يخفيها حتى توصل مكانها، وتطلع من الجهة الثانية.'],
      extras: [A(SPLIT, { def: 'letters' }), PLAYHEAD],
      c: merge({
        direction: { ar: 'الاتجاه', ui: 'chips', items: ['للأعلى', 'للأسفل', 'لليسار', 'لليمين'] },
        distance: S('المسافة (من حجم الخط)', 0, 400, 1, '%'),
        rotation: S('ميلان أثناء الدخول', -90, 90, 1, '°'),
        blur: S('الضبابية', 0, 100, 0.5, 'px', { group: 'look' }),
        fade: { ar: 'مع تلاشي', group: 'look' },
        padding: S('هامش القناع', -50, 200, 1, 'px', { group: 'look' })
      }, TIMING_C()),
      presets: [
        { n: ['Rise from line', 'صعود من الخط'], p: { direction: 'up', distance: 110, rotation: 0, blur: 0, fade: false, easing: 'expo', stagger: 0.04, duration: 0.6 } },
        { n: ['Word drop', 'سقوط الكلمات'], p: { direction: 'down', distance: 110, rotation: 0, blur: 4, fade: false, easing: 'back', stagger: 0.08, duration: 0.6 } },
        { n: ['Tilted rise', 'صعود مائل'], p: { direction: 'up', distance: 120, rotation: 12, blur: 0, fade: true, easing: 'expo', stagger: 0.03, duration: 0.7 } },
        { n: ['Side slide', 'انزلاق جانبي'], p: { direction: 'left', distance: 60, rotation: 0, blur: 8, fade: true, easing: 'expo', stagger: 0.02, duration: 0.6 } }
      ]
    },
    textSoftWipe: {
      sec: 'text.reveals', need: 'text', preview: 'text',
      icon: '<path d="M4 7h16M4 12h16M4 17h10"/><path d="M14 4l4 16" opacity=".55"/>',
      name: ['Soft Wipe Reveal', 'كشف بمسح ناعم'],
      kw: ['soft wipe reveal feather gradient sweep text blur edge glow', 'كشف مسح ناعم تدرج حافة متوهجة نص ضبابية'],
      desc: ['A feathered front sweeps through the text, letting each letter emerge from a blur with an optional glowing edge color.',
        'حافة ناعمة تمسح النص وتُظهر الحروف من الضبابية، مع لون متوهج على الحافة إن أردت.'],
      extras: [SPLIT, PLAYHEAD],
      c: {
        order: { ar: 'اتجاه المسح', ui: 'chips', items: ORDER_AR, group: 'timing' },
        mode: { ar: 'الوضع', items: MODE_AR, group: 'timing' },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' },
        duration: S('مدة المسح', 0.05, 8, 0.05, 's', { group: 'timing' }),
        feather: S('نعومة الحافة (عدد الحروف)', 0.5, 40, 0.5, ''),
        blur: S('الضبابية', 0, 100, 0.5, 'px', { group: 'look' }),
        rise: S('الصعود', -200, 200, 1, 'px'),
        edgeGlow: { ar: 'لون على الحافة', group: 'look' },
        edgeColor: { ar: 'لون الحافة', group: 'look', vis: function (p) { return !!p.edgeGlow; } },
        start: START
      },
      presets: [
        { n: ['Soft', 'ناعم'], p: { feather: 6, blur: 12, rise: 0, edgeGlow: false, duration: 1.2, easing: 'inout' } },
        { n: ['Glowing edge', 'حافة متوهجة'], p: { feather: 4, blur: 8, rise: 0, edgeGlow: true, edgeColor: '#f0abfc', duration: 1.4, easing: 'inout' } },
        { n: ['Misty rise', 'صعود ضبابي'], p: { feather: 10, blur: 30, rise: 24, edgeGlow: false, duration: 1.8, easing: 'smooth' } }
      ]
    },
    // ---------------------------------------------------------------- Typing & Code
    scrambleText: {
      sec: 'text.typing', need: 'text', preview: 'text',
      icon: '<path d="M4 7h4M10 7h2M14 7h6"/><path d="M4 12h3M9 12h5M16 12h4" opacity=".55"/><path d="M5 17l2-2 2 2M14 17h5" />',
      name: ['Scramble Text', 'نص مشفّر'],
      kw: ['scramble decode encode hacker matrix random characters cipher glitch binary hex', 'تشفير فك شفرة هاكر ماتريكس حروف عشوائية جليتش ثنائي'],
      desc: ['Decode the text out of random characters (letters, symbols, binary, hex, digits or Arabic letters), or encode it away at the end. Spaces and line breaks stay put; stacks with other text tools.',
        'يفك النص من حروف عشوائية (حروف، رموز، ثنائي، هكس، أرقام أو حروف عربية) أو يشفّره في النهاية. المسافات والأسطر تبقى مكانها، ويشتغل مع أدوات النص الثانية.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: ['فك التشفير', 'تشفير في النهاية', 'الاثنين'], group: 'timing' },
        style: { ar: 'الأسلوب', ui: 'chips', items: ['الكل مشفّر ثم يتضح', 'موجة تكتب الحروف'] },
        charset: { ar: 'الحروف العشوائية', ui: 'chips', items: ['تلقائي', 'حروف', 'رموز', 'ثنائي 01', 'هكس', 'أرقام', 'عربي'] },
        order: { ar: 'الترتيب', ui: 'chips', items: ORDER_AR, group: 'timing' },
        duration: S('المدة', 0.1, 10, 0.05, 's', { group: 'timing' }),
        window: S('مدة تشفير كل حرف', 0.02, 3, 0.01, 's', { group: 'timing' }),
        rate: S('سرعة تغيّر الحروف', 1, 60, 1, '/s'),
        seed: S('البذرة', 1, 100, 1, ''),
        start: START
      },
      presets: [
        { n: ['Decode', 'فك شفرة'], p: { style: 'decode', charset: 'auto', order: 'forward', duration: 1.5, window: 0.4, rate: 20 } },
        { n: ['Matrix', 'ماتريكس'], p: { style: 'wave', charset: 'binary', order: 'random', duration: 2, window: 0.6, rate: 30 } },
        { n: ['Hacker', 'هاكر'], p: { style: 'decode', charset: 'symbols', order: 'random', duration: 1.2, window: 0.3, rate: 24 } },
        { n: ['Arabic cipher', 'شفرة عربية'], p: { style: 'decode', charset: 'arabic', order: 'forward', duration: 1.6, window: 0.5, rate: 16 } }
      ]
    },
    wordRotator: {
      sec: 'text.typing', need: 'textOrNone', preview: 'text',
      icon: '<path d="M4 9h7M4 15h7" opacity=".55"/><rect x="12.5" y="6" width="8" height="12" rx="2"/><path d="M16.5 9v6M14.8 10.7l1.7-1.7 1.7 1.7"/>',
      name: ['Word Rotator', 'تبديل الكلمات'],
      kw: ['word rotator rotating words cycle swap slot changing word typing scramble headline', 'تبديل كلمات تدوير الكلمات تغيير كلمة متكررة عنوان'],
      desc: ['One slot in a sentence cycles through your words ("We build | apps | sites | brands"): slide, fade, retype, scramble or cut, letter by letter, with a fixed text before and after.',
        'خانة في الجملة تتبدل بين كلماتك ("نصمم | تطبيقات | مواقع | هويات"): انزلاق أو تلاشي أو إعادة كتابة أو تشفير أو قطع، حرف حرف، مع نص ثابت قبلها وبعدها.'],
      extras: [{ id: 'words', type: 'text', label: ['Words (separate with |)', 'الكلمات (افصل بينها بـ |)'], def: 'Design|Motion|Story', live: true },
        { id: 'prefix', type: 'text', label: ['Text before', 'النص قبلها'], def: '', live: true, half: true },
        { id: 'suffix', type: 'text', label: ['Text after', 'النص بعدها'], def: '', live: true, half: true }, PLAYHEAD],
      c: {
        style: { ar: 'الانتقال', ui: 'chips', items: ['انزلاق', 'تلاشي', 'كتابة', 'تشفير', 'قطع'] },
        hold: S('مدة كل كلمة', 0, 10, 0.05, 's', { group: 'timing' }),
        transition: S('مدة الانتقال', 0.05, 4, 0.05, 's', { group: 'timing' }),
        distance: S('مسافة الانزلاق (من حجم الخط)', 0, 300, 1, '%', { vis: function (p) { return p.style === 'slide'; } }),
        blur: S('الضبابية', 0, 100, 0.5, 'px', { group: 'look', vis: function (p) { return has(p.style, ['slide', 'fade']); } }),
        stagger: S('التتابع بين الحروف', 0, 0.2, 0.005, 's', { group: 'timing', vis: function (p) { return has(p.style, ['slide', 'fade']); } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing', vis: function (p) { return has(p.style, ['slide', 'fade']); } },
        loop: { ar: 'تكرار من الأول', group: 'timing' },
        cursor: { ar: 'مؤشر الكتابة', vis: function (p) { return p.style === 'type'; } },
        start: START
      },
      presets: [
        { n: ['Roll up', 'تدوير لأعلى'], p: { style: 'slide', hold: 1.2, transition: 0.6, distance: 100, blur: 6, stagger: 0.02, easing: 'expo' } },
        { n: ['Retype', 'إعادة كتابة'], p: { style: 'type', hold: 1.4, transition: 0.9, cursor: true } },
        { n: ['Decode', 'فك شفرة'], p: { style: 'scramble', hold: 1.2, transition: 0.7 } },
        { n: ['Soft fade', 'تلاشي ناعم'], p: { style: 'fade', hold: 1.3, transition: 0.8, blur: 12, stagger: 0.01, easing: 'smooth' } },
        { n: ['Quick cut', 'قطع سريع'], p: { style: 'cut', hold: 0.6, transition: 0.1 } }
      ]
    },
    // ---------------------------------------------------------------- Highlights & Boxes
    textHighlight: {
      sec: 'text.highlight', need: 'text', preview: 'text',
      icon: '<path d="M4 15.5h16" stroke-width="5" opacity=".45"/><path d="M6 10h12"/>',
      name: ['Text Highlight', 'تظليل النص'],
      kw: ['highlight marker highlighter emphasis band behind text draw on', 'تظليل هايلايتر قلم تحديد تمييز خلف النص رسم'],
      desc: ['A marker band behind the text that draws itself on, left to right for English and right to left for Arabic. Full height or a low half-band, slanted, rounded, any color and blend mode.',
        'شريط تظليل خلف النص يرسم نفسه، من اليسار لليمين للإنجليزي ومن اليمين لليسار للعربي. بارتفاع كامل أو نصف سفلي، مائل ومستدير، بأي لون وطريقة دمج.'],
      extras: [{ id: 'blend', type: 'dd', label: ['Blend', 'طريقة الدمج'], def: 'normal', live: true,
        items: [['normal', 'Normal', 'عادي'], ['multiply', 'Multiply', 'مضاعفة'], ['screen', 'Screen', 'شاشة'], ['overlay', 'Overlay', 'تراكب']] }, PLAYHEAD],
      c: merge({
        color: { ar: 'اللون', group: 'look' },
        opacity: S('الشفافية', 0, 100, 1, '%', { group: 'look' }),
        height: S('الارتفاع', 5, 200, 1, '%'),
        offset: S('الإزاحة العمودية', -100, 100, 1, '%'),
        padX: S('الهامش الأفقي', -50, 200, 1, 'px'),
        padY: S('الهامش العمودي', -50, 200, 1, 'px'),
        roundness: S('الاستدارة', 0, 200, 1, 'px', { group: 'look' }),
        skew: S('الميل', -45, 45, 1, '°', { group: 'look' }),
        direction: { ar: 'اتجاه الرسم', ui: 'chips', items: DIR_AR }
      }, DECO_T),
      presets: [
        { n: ['Marker', 'قلم تحديد'], p: { color: '#a855f7', opacity: 85, height: 100, offset: 0, skew: -8, roundness: 6 } },
        { n: ['Low band', 'شريط سفلي'], p: { color: '#f0abfc', opacity: 70, height: 42, offset: 8, skew: 0, roundness: 2 } },
        { n: ['Pill', 'كبسولة'], p: { color: '#7c3aed', opacity: 100, height: 100, offset: 0, padX: 24, padY: 10, skew: 0, roundness: 200 } },
        { n: ['Yellow highlighter', 'هايلايتر أصفر'], p: { color: '#fde047', opacity: 90, height: 60, offset: 10, skew: -4, roundness: 3, blend: 'multiply' } }
      ]
    },
    textUnderline: {
      sec: 'text.highlight', need: 'text', preview: 'text',
      icon: '<path d="M7 5v6a5 5 0 0 0 10 0V5"/><path d="M4 19c2-2 4-2 6 0s4 2 6 0 3-2 4 0"/>',
      name: ['Text Underline', 'خط تحت النص'],
      kw: ['underline strike strikethrough overline double wavy zigzag line draw on', 'خط تحت شطب خط فوق مزدوج متموج متعرج رسم'],
      desc: ['A line that draws itself under, through or over the text: straight, double, wavy or zigzag, with round caps, from either side or the center.',
        'خط يرسم نفسه تحت النص أو عليه أو فوقه: مستقيم أو مزدوج أو متموج أو متعرّج، بأطراف دائرية، من أي جهة أو من المنتصف.'],
      extras: [PLAYHEAD],
      c: merge({
        style: { ar: 'النوع', ui: 'chips', items: ['تحت النص', 'شطب', 'فوق النص', 'مزدوج', 'متموج', 'متعرّج'] },
        color: { ar: 'اللون', group: 'look' },
        width: S('السماكة', 0.5, 60, 0.5, 'px', { group: 'look' }),
        offset: S('المسافة عن النص', -200, 200, 1, 'px'),
        extend: S('امتداد الطرفين', -100, 200, 1, 'px'),
        waveSize: S('ارتفاع الموجة', 0, 60, 0.5, 'px', { vis: function (p) { return has(p.style, ['wavy', 'zigzag']); } }),
        waveLength: S('طول الموجة', 4, 300, 1, 'px', { vis: function (p) { return has(p.style, ['wavy', 'zigzag']); } }),
        direction: { ar: 'اتجاه الرسم', ui: 'chips', items: DIR_AR }
      }, DECO_T),
      presets: [
        { n: ['Underline', 'خط تحت'], p: { style: 'underline', width: 6, offset: 8, direction: 'auto' } },
        { n: ['Strike', 'شطب'], p: { style: 'strike', width: 5, offset: 0, direction: 'auto', color: '#f87171' } },
        { n: ['Squiggle', 'خط متموج'], p: { style: 'wavy', width: 4, waveSize: 6, waveLength: 30, offset: 12, direction: 'auto' } },
        { n: ['Double', 'مزدوج'], p: { style: 'double', width: 3, offset: 8, direction: 'center' } }
      ]
    },
    textBox: {
      sec: 'text.highlight', need: 'text', preview: 'text',
      icon: '<rect x="3" y="6.5" width="18" height="11" rx="3.5"/><path d="M7.5 12h9"/>',
      name: ['Text Box', 'إطار النص'],
      kw: ['text box background label pill tag button caption plate padding auto size', 'إطار نص خلفية ملصق كبسولة وسم زر تعليق هامش حجم تلقائي'],
      desc: ['A rounded box behind the text that always fits it (padding, fill, border) and grows, wipes or fades in. Change the text and the box follows.',
        'إطار مستدير خلف النص يلائمه دائمًا (هامش وتعبئة وحدود) ويظهر بالتكبير أو المسح أو التلاشي. غيّر النص والإطار يتبعه.'],
      extras: [PLAYHEAD],
      c: merge({
        style: { ar: 'الظهور', ui: 'chips', items: ['تكبير', 'مسح', 'مسح من اليمين', 'تلاشي', 'ثابت'] },
        fill: { ar: 'لون التعبئة', group: 'look' },
        fillOpacity: S('شفافية التعبئة', 0, 100, 1, '%', { group: 'look' }),
        stroke: { ar: 'لون الحدود', group: 'look', vis: function (p) { return Number(p.strokeWidth) > 0; } },
        strokeWidth: S('سماكة الحدود', 0, 40, 0.5, 'px', { group: 'look' }),
        padX: S('الهامش الأفقي', -50, 300, 1, 'px'),
        padY: S('الهامش العمودي', -50, 300, 1, 'px'),
        roundness: S('الاستدارة', 0, 300, 1, 'px', { group: 'look' })
      }, DECO_T),
      presets: [
        { n: ['Pill', 'كبسولة'], p: { style: 'grow', fill: '#7c3aed', fillOpacity: 100, strokeWidth: 0, padX: 32, padY: 18, roundness: 300, easing: 'back' } },
        { n: ['Outline tag', 'وسم بحدود'], p: { style: 'wipe', fillOpacity: 0, stroke: '#f0abfc', strokeWidth: 3, padX: 24, padY: 14, roundness: 12, easing: 'expo' } },
        { n: ['Glass label', 'ملصق شفاف'], p: { style: 'fade', fill: '#ffffff', fillOpacity: 18, stroke: '#ffffff', strokeWidth: 1.5, padX: 28, padY: 16, roundness: 18, easing: 'smooth' } },
        { n: ['Lower third', 'شريط سفلي'], p: { style: 'wipe', fill: '#140f1f', fillOpacity: 90, strokeWidth: 0, padX: 40, padY: 20, roundness: 4, easing: 'expo' } }
      ]
    },
    wordColor: {
      sec: 'text.highlight', need: 'text', preview: 'text',
      icon: '<path d="M3 12h4M17 12h4" opacity=".45"/><path d="M9 12h6" stroke-width="3.2"/><path d="M12 6v2M12 16v2" opacity=".55"/>',
      name: ['Word Emphasis', 'إبراز الكلمات'],
      kw: ['word emphasis color highlight keyword accent pop scale lift dim others pulse', 'إبراز كلمة لون تمييز كلمة مفتاحية تكبير رفع تعتيم الباقي نبض'],
      desc: ['Picks words (or letters) by number and makes them stand out: a new color, a pop in size, a lift, and the rest of the line dims. Once, in and out, or pulsing.',
        'يختار كلمات (أو حروف) برقمها ويبرزها: لون جديد، تكبير، ارتفاع بسيط، وتعتيم باقي السطر. مرة وحدة، أو دخول وخروج، أو نبض متكرر.'],
      extras: [{ id: 'split', type: 'dd', label: ['Count by', 'العد حسب'], def: 'words', live: true, items: [['words', 'Words', 'الكلمات'], ['letters', 'Letters', 'الحروف']] }, PLAYHEAD],
      c: {
        from: S('من الكلمة رقم', 1, 200, 1, ''),
        to: S('إلى الكلمة رقم (0 = نفسها)', 0, 200, 1, ''),
        color: { ar: 'لون الإبراز', group: 'look' },
        scale: S('الحجم', 0, 300, 1, '%'),
        lift: S('الارتفاع', -200, 200, 1, 'px'),
        dim: S('تعتيم باقي الكلمات', 0, 100, 1, '%', { group: 'look' }),
        mode: { ar: 'الوضع', ui: 'chips', items: ['دخول', 'دخول وخروج', 'نبض'], group: 'timing' },
        rate: S('سرعة النبض', 0.1, 6, 0.1, 'Hz', { group: 'timing', vis: function (p) { return p.mode === 'pulse'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' },
        duration: S('المدة', 0.05, 5, 0.05, 's', { group: 'timing' }),
        stagger: S('التتابع', 0, 0.5, 0.005, 's', { group: 'timing' }),
        start: START
      },
      presets: [
        { n: ['Accent', 'لون مميز'], p: { color: '#f0abfc', scale: 112, lift: 0, dim: 0, mode: 'in', easing: 'back' } },
        { n: ['Spotlight word', 'تسليط على كلمة'], p: { color: '#ffffff', scale: 118, lift: 6, dim: 65, mode: 'in', easing: 'expo' } },
        { n: ['Pulse', 'نبض'], p: { color: '#c084fc', scale: 120, lift: 0, dim: 0, mode: 'pulse', rate: 1 } }
      ]
    },
    // ---------------------------------------------------------------- Arabic Type
    kashida: {
      sec: 'text.arabic', need: 'text', preview: 'text',
      icon: '<path d="M20 9v4a2 2 0 0 1-2 2H6"/><path d="M6 15c-1.5 0-2.5-1-2.5-2.5" /><path d="M9 15h6" stroke-width="3" opacity=".55"/>',
      name: ['Kashida', 'الكشيدة (التطويل)'],
      kw: ['kashida tatweel arabic stretch elongate justify calligraphy', 'كشيدة تطويل تمطيط مد الحروف عربي خط زخرفة'],
      desc: ['Animated Arabic stretching: inserts tatweel only where Arabic joins allow it (never after non-joining letters or inside lam-alef), at the best joint of each word or every joint, and stretches, shrinks or breathes.',
        'تطويل عربي متحرك: يضيف الكشيدة فقط في أماكن الوصل الصحيحة (لا بعد الحروف اللي ما تتصل ولا داخل لام ألف)، في أفضل وصلة بكل كلمة أو في كل الوصلات، ويمدّ أو ينكمش أو يتنفس.'],
      extras: [PLAYHEAD],
      c: {
        amount: S('طول الكشيدة', 0, 20, 1, ''),
        placement: { ar: 'المكان', ui: 'chips', items: ['أفضل وصلة', 'كل الوصلات', 'أول وصلة'] },
        motion: { ar: 'الحركة', ui: 'chips', items: ['تمدد', 'انكماش', 'تنفّس', 'ثابت'], group: 'timing' },
        duration: S('المدة (أو مدة النفَس)', 0.1, 10, 0.05, 's', { group: 'timing', vis: function (p) { return p.motion !== 'static'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing', vis: function (p) { return has(p.motion, ['grow', 'shrink']); } },
        start: START
      },
      presets: [
        { n: ['Stretch', 'تمدد'], p: { amount: 4, placement: 'best', motion: 'grow', duration: 1.2, easing: 'inout' } },
        { n: ['Breathe', 'تنفّس'], p: { amount: 3, placement: 'best', motion: 'breathe', duration: 2 } },
        { n: ['Calligraphy', 'خط مزخرف'], p: { amount: 8, placement: 'best', motion: 'static' } }
      ]
    },
    harakat: {
      sec: 'text.arabic', need: 'text', preview: 'text',
      icon: '<path d="M5 15h14"/><path d="M8 9l3-1M13 8l3-1" /><circle cx="12" cy="19" r="1"/>',
      name: ['Harakat', 'الحركات (التشكيل)'],
      kw: ['harakat tashkeel diacritics vowels fatha damma kasra sukun shadda arabic', 'حركات تشكيل فتحة ضمة كسرة سكون شدة تنوين عربي'],
      desc: ['Arabic diacritics with a life of their own: they appear letter by letter after the text, hide completely, or blink. Works on any vowelled text and keeps the letters untouched.',
        'التشكيل العربي له حركته الخاصة: يظهر حرف حرف بعد النص، أو يختفي كليًا، أو يومض. يشتغل على أي نص مشكّل ويحافظ على الحروف كما هي.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'الأسلوب', ui: 'chips', items: ['ظهور تدريجي', 'إخفاء الكل', 'وميض'] },
        mode: { ar: 'الوضع', items: MODE_AR, group: 'timing', vis: function (p) { return p.style === 'reveal'; } },
        order: { ar: 'الترتيب', items: ['ترتيب القراءة', 'عشوائي'], group: 'timing', vis: function (p) { return p.style === 'reveal'; } },
        duration: S('المدة', 0.1, 10, 0.05, 's', { group: 'timing', vis: function (p) { return p.style === 'reveal'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing', vis: function (p) { return p.style === 'reveal'; } },
        rate: S('سرعة الوميض', 0.1, 10, 0.1, 'Hz', { group: 'timing', vis: function (p) { return p.style === 'blink'; } }),
        start: START
      },
      presets: [
        { n: ['Reveal', 'ظهور'], p: { style: 'reveal', mode: 'in', order: 'reading', duration: 1.5, easing: 'linear' } },
        { n: ['Sprinkle', 'رشّ عشوائي'], p: { style: 'reveal', mode: 'in', order: 'random', duration: 1.2, easing: 'smooth' } },
        { n: ['Blink', 'وميض'], p: { style: 'blink', rate: 1 } }
      ]
    },
    arabicDigits: {
      sec: 'text.arabic', need: 'text', preview: 'text',
      icon: '<path d="M6 7c0 2 1 3 3 3M6 7v10M14 7l-1 5h5M18 7v10"/>',
      name: ['Arabic Digits', 'الأرقام العربية'],
      kw: ['arabic digits numerals hindi eastern persian western convert punctuation comma question mark percent', 'أرقام عربية هندية فارسية لاتينية تحويل علامات ترقيم فاصلة علامة استفهام نسبة'],
      desc: ['Converts every digit in the text, live: Arabic-Indic ١٢٣, Eastern ۱۲۳ or Western 123, with Arabic punctuation (، ؛ ؟ ٪ and the Arabic decimal and thousands signs). Works on top of counters and timers.',
        'يحوّل كل الأرقام في النص مباشرة: عربية ١٢٣ أو فارسية ۱۲۳ أو لاتينية 123، مع علامات الترقيم العربية (، ؛ ؟ ٪ والفاصلة العشرية وفاصل الآلاف). يشتغل فوق العدادات والمؤقتات.'],
      c: {
        digits: { ar: 'الأرقام', ui: 'chips', items: ['عربية ١٢٣', 'فارسية ۱۲۳', 'لاتينية 123'] },
        punctuation: { ar: 'تحويل علامات الترقيم' }
      }
    },
    // ---------------------------------------------------------------- Numbers & Time
    timer: {
      sec: 'text.numbers', need: 'textOrNone', preview: 'text',
      icon: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M10 3h4"/>',
      name: ['Timer', 'المؤقّت'],
      kw: ['timer countdown count up stopwatch clock time hours minutes seconds centiseconds days', 'مؤقت عد تنازلي تصاعدي ساعة إيقاف وقت ساعات دقائق ثواني أيام'],
      desc: ['Countdown, count-up or a running clock: MM:SS, HH:MM:SS, seconds, centiseconds or day/hour/minute labels, Arabic digits, any speed. With nothing selected it makes a new text layer.',
        'عد تنازلي أو تصاعدي أو ساعة تمشي: دقائق:ثواني، ساعات:دقائق:ثواني، ثواني فقط، أجزاء من الثانية، أو أيام وساعات ودقائق بأحرف، بأرقام عربية وبأي سرعة. بدون تحديد ينشئ طبقة نص جديدة.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'النوع', ui: 'chips', items: ['مؤقّت', 'ساعة'] },
        from: S('من (ثانية)', 0, 360000, 1, 's', { input: 'number', vis: function (p) { return p.mode !== 'clock'; }, hint: ['From above To = countdown, from below = count-up.', 'إذا كان "من" أكبر من "إلى" يصير عد تنازلي، وإلا تصاعدي.'] }),
        to: S('إلى (ثانية)', 0, 360000, 1, 's', { input: 'number', vis: function (p) { return p.mode !== 'clock'; } }),
        speed: S('السرعة', 0, 100, 0.1, '×', { group: 'timing' }),
        format: { ar: 'الصيغة', ui: 'chips', items: ['تلقائي', 'MM:SS', 'HH:MM:SS', 'ثواني', 'MM:SS.cc', 'أيام وساعات'] },
        digits: { ar: 'الأرقام', items: ['لاتينية 123', 'عربية ١٢٣'] },
        leadingZero: { ar: 'صفر في البداية (05 بدل 5)' },
        hour: S('الساعة', 0, 23, 1, '', { vis: function (p) { return p.mode === 'clock'; } }),
        minute: S('الدقيقة', 0, 59, 1, '', { vis: function (p) { return p.mode === 'clock'; } }),
        hour12: { ar: 'نظام 12 ساعة', vis: function (p) { return p.mode === 'clock'; } },
        start: START
      },
      presets: [
        { n: ['1 min countdown', 'عد تنازلي دقيقة'], p: { mode: 'timer', from: 60, to: 0, speed: 1, format: 'mmss' } },
        { n: ['Stopwatch', 'ساعة إيقاف'], p: { mode: 'timer', from: 0, to: 3600, speed: 1, format: 'mmsscc' } },
        { n: ['Launch countdown', 'عد تنازلي للإطلاق'], p: { mode: 'timer', from: 266400, to: 0, speed: 3600, format: 'labels' } },
        { n: ['Clock', 'ساعة'], p: { mode: 'clock', hour: 9, minute: 41, hour12: false, format: 'auto', speed: 1 } }
      ]
    }
  });
})();
