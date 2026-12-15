/* SaaSFlow panel - tool catalogue: categories, names, descriptions, control ranges and Arabic labels.
 * Control ids, types, English names, dropdown values and defaults come from js/defs.js (generated from
 * the host script), so the panel and After Effects always agree. */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});

  var MODE_AR = ['دخول', 'خروج', 'دخول وخروج'];
  var EASE_AR = ['ناعم', 'أسّي', 'ارتداد خلفي', 'مطاطي', 'خطي', 'ناعم من الطرفين'];
  var DIR4_AR = ['من اليسار لليمين', 'من اليمين لليسار', 'من الأعلى للأسفل', 'من الأسفل للأعلى'];
  var S = function (ar, min, max, step, unit, more) {
    var o = { ar: ar, min: min, max: max, step: step, unit: unit || '' };
    if (more) { for (var k in more) { if (more.hasOwnProperty(k)) { o[k] = more[k]; } } }
    return o;
  };
  var START = S('البداية', 0, 10, 0.05, 's', { linkedOnly: true });
  var ORDER = { id: 'order', type: 'dd', label: ['Order', 'الترتيب'], def: 'layers', live: true,
    items: [['layers', 'Layer order', 'ترتيب الطبقات'], ['reverse', 'Reverse', 'معكوس'], ['selection', 'Selection order', 'ترتيب التحديد'],
      ['position', 'Left to right', 'من اليسار لليمين'], ['rtl', 'Right to left', 'من اليمين لليسار'], ['random', 'Random', 'عشوائي']] };
  var PLAYHEAD = { id: 'atPlayhead', type: 'cb', label: ['Start at playhead', 'البدء من مؤشر الوقت'], def: true, applyOnly: true };
  // added to every tool the host marks as motion (see controlsOf)
  var MB = { id: 'mb', type: 'cb', label: ['Motion blur', 'موشن بلور'], def: false, live: true, group: 'motion' };
  var MB_AMOUNT = { id: 'mbAmount', type: 'sl', label: ['Blur strength', 'قوة البلور'], def: 100, live: true, group: 'motion',
    min: 0, max: 400, step: 5, unit: '%', vis: function (p) { return !!p.mb; },
    hint: ['The composition’s shutter angle (100% = 180°). It applies to every blurred layer in the comp.',
      'زاوية الغالق في الكومب (100% = 180°)، وتنطبق على كل الطبقات اللي عليها موشن بلور في نفس الكومب.'] };
  var has = function (v, list) { return list.indexOf(v) >= 0; };

  var META = {
    // ---------------------------------------------------------------- TEXT
    textAnim: {
      sec: 'text.animators', need: 'text', preview: 'text',
      name: ['Text Animation', 'تحريك النص'],
      kw: ['animate text letters words lines kinetic typography fade slide', 'تحريك نص حروف كلمات أسطر كتابة متحركة ظهور'],
      desc: ['Animate letters, words or lines with ready-made styles.', 'حرّك الحروف أو الكلمات أو الأسطر بأنماط جاهزة.'],
      extras: [{ id: 'split', type: 'dd', label: ['Animate by', 'التحريك حسب'], def: 'letters', live: true,
        items: [['letters', 'Letters', 'الحروف'], ['words', 'Words', 'الكلمات'], ['lines', 'Lines', 'الأسطر']] }, PLAYHEAD],
      c: {
        style: { ar: 'النمط', ui: 'chips', items: ['صعود', 'هبوط', 'من اليسار', 'من اليمين', 'تلاشي', 'تكبير', 'تقريب', 'ضبابي', 'نبضة', 'دوران', 'مطاطي', 'تباعد'] },
        order: { ar: 'الترتيب', ui: 'chips', items: ['أمامي', 'عكسي', 'من المنتصف', 'من الأطراف', 'عشوائي'] },
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        amount: S('المسافة', 0, 300, 1, 'px', { vis: function (p) { return has(p.style, ['rise', 'drop', 'left', 'right', 'elastic', 'spread']); } }),
        delay: S('التأخير بين الوحدات', 0, 0.3, 0.005, 's'),
        duration: S('المدة', 0.05, 3, 0.05, 's'),
        blur: S('الضبابية', 0, 50, 0.5, 'px'),
        start: START
      }
    },
    typing: {
      sec: 'text.typing', need: 'text', preview: 'text',
      name: ['Typing', 'الكتابة الآلية'],
      kw: ['typewriter type writer cursor caret keyboard', 'آلة كاتبة كتابة مؤشر لوحة مفاتيح'],
      desc: ['Typewriter text with a blinking cursor and a human rhythm.', 'كتابة آلية بمؤشر وامض وإيقاع بشري طبيعي.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: MODE_AR },
        speed: S('السرعة (حرف/ث)', 1, 60, 0.5, ''),
        cursor: { ar: 'المؤشر', items: ['خط عمودي', 'شرطة سفلية', 'بدون'] },
        blink: S('سرعة الوميض', 0, 6, 0.1, '', { vis: function (p) { return p.cursor !== 'none'; } }),
        humanize: S('الطابع البشري', 0, 100, 1, '%'),
        unit: { ar: 'الوحدة', items: ['حروف', 'كلمات'] },
        start: START
      }
    },
    exploder: {
      sec: 'text.letters', need: 'text', preview: 'text',
      name: ['Exploder', 'تفجير النص'],
      kw: ['explode scatter shatter assemble break particles', 'انفجار بعثرة تفكيك تجميع تحطيم'],
      desc: ['Blast letters apart or assemble them from pieces.', 'بعثرة الحروف في كل اتجاه أو تجميعها من القطع.'],
      extras: [{ id: 'split', type: 'dd', label: ['Pieces', 'القطع'], def: 'letters', live: true, items: [['letters', 'Letters', 'الحروف'], ['words', 'Words', 'الكلمات']] }, PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: ['تفجير', 'تجميع'] },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        strength: S('القوة', 0, 1500, 5, 'px'),
        rotation: S('الدوران', -720, 720, 5, '°'),
        randomness: S('العشوائية', 0, 100, 1, '%'),
        duration: S('المدة', 0.1, 4, 0.05, 's'),
        stagger: S('التتابع', 0, 0.2, 0.005, 's'),
        blur: S('الضبابية', 0, 50, 0.5, 'px'),
        gravity: S('الجاذبية', -1000, 1000, 10, ''),
        seed: S('البذرة', 1, 100, 1, ''),
        start: START
      }
    },
    counter: {
      sec: 'text.numbers', need: 'textOrNone', preview: 'counter',
      name: ['Counter', 'العدّاد'],
      kw: ['number count up countdown percent price digits', 'رقم أرقام عد تصاعدي تنازلي نسبة سعر'],
      desc: ['Count up numbers with separators, prefix, suffix and Arabic digits.', 'عدّاد أرقام بفواصل وبادئة ولاحقة وأرقام عربية.'],
      extras: [{ id: 'prefix', type: 'text', label: ['Prefix', 'البادئة'], def: '', live: true, half: true },
        { id: 'suffix', type: 'text', label: ['Suffix', 'اللاحقة'], def: '', live: true, half: true }, PLAYHEAD],
      c: {
        from: S('من', -1000000, 1000000, 1, '', { input: 'number' }),
        to: S('إلى', -1000000, 1000000, 1, '', { input: 'number' }),
        decimals: S('الخانات العشرية', 0, 6, 1, ''),
        duration: S('المدة', 0.1, 10, 0.1, 's'),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        separator: { ar: 'فاصل الآلاف', items: ['فاصلة', 'مسافة', 'نقطة', 'بدون'] },
        digits: { ar: 'الأرقام', items: ['لاتينية 123', 'عربية ١٢٣'] },
        start: START
      }
    },
    // ---------------------------------------------------------------- ANIMATE
    uiSequence: {
      sec: 'anim.entrance', need: 'layers', preview: 'ui',
      name: ['UI Sequence', 'تتابع الواجهة'],
      kw: ['stagger cascade sequence list cards elements one by one', 'تتابع تسلسل عناصر قائمة بطاقات واحد تلو الآخر ظهور'],
      desc: ['Bring UI elements in one after another.', 'إظهار عناصر الواجهة واحدًا تلو الآخر.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        style: { ar: 'النمط', ui: 'chips', items: ['ظهور للأعلى', 'ظهور للأسفل', 'انزلاق لليسار', 'انزلاق لليمين', 'تكبير', 'نبضة', 'ضبابي', 'تلاشي'] },
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        stagger: S('التتابع', 0, 0.5, 0.01, 's'),
        duration: S('المدة', 0.1, 3, 0.05, 's'),
        distance: S('المسافة', 0, 400, 1, 'px', { vis: function (p) { return has(p.style, ['fadeUp', 'fadeDown', 'slideLeft', 'slideRight', 'blur']); } }),
        start: START
      }
    },
    bounce: {
      sec: 'anim.entrance', need: 'layers', preview: 'ui',
      name: ['Bounce', 'الارتداد'],
      kw: ['bounce elastic overshoot spring pop drop', 'ارتداد نابض مرن زنبرك سقوط قفز'],
      desc: ['Springy pop, drop or slide in, or inertia after your keyframes.', 'ظهور نابض أو سقوط أو انزلاق، أو ارتداد بعد مفاتيحك.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: ['ظهور نابض', 'سقوط', 'انزلاق', 'بعد المفاتيح'] },
        direction: { ar: 'الاتجاه', items: ['من الأسفل', 'من الأعلى', 'من اليسار', 'من اليمين'], vis: function (p) { return has(p.mode, ['drop', 'slide']); } },
        elasticity: S('المرونة', 0, 100, 1, '%'),
        frequency: S('التردد', 0.5, 8, 0.1, 'Hz'),
        decay: S('التخامد', 0.5, 15, 0.1, ''),
        distance: S('المسافة', 0, 1200, 5, 'px', { vis: function (p) { return has(p.mode, ['drop', 'slide']); } }),
        start: START
      }
    },
    carousel: {
      sec: 'grid.carousel', need: 'two', preview: 'ui',
      name: ['Carousel', 'الدوّار'],
      kw: ['carousel slider cards 3d ring coverflow cover flow gallery rotate wheel drum picker stack deck', 'دوار كاروسيل سلايدر بطاقات ثلاثي معرض تدوير عجلة رزمة كوفر فلو'],
      desc: ['Cards on a 3D ring, a curve, a cover flow, a stack or a wheel.', 'بطاقات في حلقة ثلاثية الأبعاد أو على منحنى أو كوفر فلو أو رزمة أو عجلة.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        style: { ar: 'الشكل', items: ['دائري', 'خط منحني', 'كوفر فلو', 'رزمة بطاقات', 'عجلة'] },
        motion: { ar: 'الحركة', items: ['خطوات', 'مستمرة', 'ثابتة'] },
        active: S('العنصر في الواجهة', 1, 20, 1, '', { hint: ['Keyframe it in After Effects (Motion: Static) to pick the front item by hand.', 'تقدر تعمل له كي فريم في أفتر إفكتس (مع الحركة: ثابتة) وتختار البطاقة الأمامية بنفسك.'] }),
        stepSize: S('عدد العناصر في كل خطوة', 1, 10, 1, '', { vis: function (p) { return p.motion === 'step'; } }),
        steps: S('عدد الخطوات (0 = تكرار دائم)', 0, 50, 1, '', { vis: function (p) { return p.motion === 'step'; } }),
        reverse: { ar: 'عكس الاتجاه', vis: function (p) { return p.motion !== 'static'; } },
        rotX: S('الميل (X)', -60, 60, 1, '°', { vis: function (p) { return p.style === 'radial'; } }),
        rotY: S('الدوران (Y)', -180, 180, 1, '°', { vis: function (p) { return p.style === 'radial' || p.style === 'line'; } }),
        radius: S('نصف القطر', 50, 2000, 5, 'px', { vis: function (p) { return p.style === 'radial' || p.style === 'wheel'; } }),
        spacing: S('التباعد', 50, 1500, 5, 'px', { vis: function (p) { return p.style === 'line' || p.style === 'coverflow'; } }),
        sideAngle: S('زاوية البطاقات الجانبية', -90, 90, 1, '°', { vis: function (p) { return p.style === 'coverflow'; } }),
        stackOffset: S('إزاحة البطاقات الخلفية', -200, 200, 1, 'px', { vis: function (p) { return p.style === 'stack'; } }),
        exitDir: { ar: 'اتجاه خروج البطاقة', items: ['يسار', 'يمين', 'أعلى', 'أسفل'], vis: function (p) { return p.style === 'stack'; } },
        hold: S('التوقف', 0, 5, 0.05, 's', { vis: function (p) { return p.motion === 'step'; } }),
        transition: S('مدة الانتقال', 0.1, 3, 0.05, 's', { vis: function (p) { return p.motion === 'step'; } }),
        speed: S('السرعة', -2, 2, 0.01, '', { vis: function (p) { return p.motion === 'continuous'; } }),
        focusScale: S('تكبير البطاقة الأمامية', 50, 200, 1, '%'),
        depthScale: S('تصغير العمق', 0, 100, 1, '%'),
        depthFade: S('تلاشي العمق', 0, 100, 1, '%'),
        depthBlur: S('ضبابية العمق', 0, 50, 0.5, 'px'),
        faceCamera: { ar: 'مواجهة الكاميرا', vis: function (p) { return p.style === 'radial' || p.style === 'wheel'; } },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, vis: function (p) { return p.motion === 'step'; } },
        start: START,
        pin1: { ar: 'نقطة ١', vis: function (p) { return p.style === 'line'; }, def: [0.12, 0.62] },
        pin2: { ar: 'نقطة ٢', vis: function (p) { return p.style === 'line'; }, def: [0.5, 0.46] },
        pin3: { ar: 'نقطة ٣', vis: function (p) { return p.style === 'line'; }, def: [0.88, 0.62] }
      }
    },
    autoInOut: {
      sec: 'anim.entrance', need: 'layers', preview: 'ui',
      name: ['Auto In-Out', 'دخول وخروج تلقائي'],
      kw: ['intro outro in out fade slide enter exit', 'دخول خروج ظهور اختفاء بداية نهاية'],
      desc: ['Entrance and exit that follow the layer’s in and out points.', 'دخول وخروج يتبعان بداية الطبقة ونهايتها تلقائيًا.'],
      c: {
        inStyle: { ar: 'نمط الدخول', ui: 'chips', items: ['بدون', 'تلاشي', 'انزلاق للأعلى', 'انزلاق للأسفل', 'انزلاق لليسار', 'انزلاق لليمين', 'تكبير', 'نبضة', 'ضبابي', 'دوران'] },
        outStyle: { ar: 'نمط الخروج', ui: 'chips', items: ['بدون', 'تلاشي', 'انزلاق للأعلى', 'انزلاق للأسفل', 'انزلاق لليسار', 'انزلاق لليمين', 'تكبير', 'نبضة', 'ضبابي', 'دوران'] },
        inDur: S('مدة الدخول', 0.1, 3, 0.05, 's'),
        outDur: S('مدة الخروج', 0.1, 3, 0.05, 's'),
        distance: S('المسافة', 0, 600, 1, 'px', { vis: function (p) { return has(p.inStyle, ['up', 'down', 'left', 'right']) || has(p.outStyle, ['up', 'down', 'left', 'right']); } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR }
      }
    },
    float: {
      sec: 'anim.loops', need: 'layers', preview: 'ui',
      name: ['Float', 'الطفو'],
      kw: ['float hover idle wiggle drift levitate', 'طفو عائم تمايل انجراف'],
      desc: ['A calm floating loop that keeps elements alive.', 'حركة طفو هادئة ومتكررة تمنح العناصر حيوية.'],
      c: {
        style: { ar: 'النمط', items: ['عمودي', 'أفقي', 'انجراف'] },
        amplitude: S('المدى', 0, 200, 1, 'px'),
        period: S('مدة الدورة', 0.5, 10, 0.1, 's'),
        rotation: S('الدوران', 0, 30, 0.5, '°'),
        scale: S('التحجيم', 0, 20, 0.5, '%'),
        randomize: { ar: 'إزاحة عشوائية للطور' }
      }
    },
    shake: {
      sec: 'quick.attention', need: 'layers', preview: 'ui',
      name: ['Shake', 'الاهتزاز'],
      kw: ['shake vibrate wiggle error jitter earthquake', 'اهتزاز رجفة خطأ ارتجاج'],
      desc: ['Error shake, impact hit or a continuous wiggle.', 'اهتزاز رسالة خطأ أو صدمة أو اهتزاز مستمر.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'النمط', items: ['خطأ', 'صدمة', 'مستمر'] },
        strength: S('القوة', 0, 150, 1, 'px'),
        frequency: S('التردد', 1, 30, 0.5, 'Hz'),
        duration: S('المدة', 0.1, 3, 0.05, 's', { vis: function (p) { return p.style !== 'wiggle'; } }),
        rotation: S('الدوران', 0, 30, 0.5, '°'),
        start: START
      }
    },
    pathDraw: {
      sec: 'anim.paths', need: 'shape', preview: 'path',
      name: ['Path Draw', 'رسم المسار'],
      kw: ['path draw trim paths stroke line write on draw on erase signature handwriting outline', 'رسم مسار خط تريم ستروك حدود كتابة يدوية توقيع مسح'],
      desc: ['Draw strokes on, erase them, or run a dash along them.', 'ارسم الخطوط تدريجيًا أو امسحها أو حرّك جزءًا منها على المسار.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: ['رسم', 'مسح', 'رسم ثم مسح', 'تكرار'],
          hint: ['Works on shape layers. For text, use Layer › Create › Create Shapes from Text first.', 'يعمل على طبقات الأشكال. للنص: Layer › Create › Create Shapes from Text أولاً.'] },
        direction: { ar: 'الاتجاه', items: ['للأمام', 'عكسي', 'من المنتصف'] },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, vis: function (p) { return p.mode !== 'loop'; } },
        duration: S('المدة', 0.1, 10, 0.05, 's'),
        length: S('طول الجزء المرسوم', 1, 100, 1, '%', { vis: function (p) { return p.mode === 'loop'; } }),
        sequential: { ar: 'المسارات واحدًا تلو الآخر' },
        start: START
      }
    },
    followPath: {
      sec: 'anim.paths', need: 'layers', preview: 'path',
      name: ['Follow Path', 'التحرك على مسار'],
      kw: ['follow path motion path orient along curve mask pen route travel trajectory', 'تحريك على مسار مسار حركة منحنى قلم ماسك اتجاه تتبع خط سير'],
      desc: ['Move layers along a pen path, a mask or a ready-made curve.', 'حرّك الطبقات على مسار مرسوم بالقلم أو ماسك أو منحنى جاهز.'],
      extras: [{ id: 'source', type: 'dd', label: ['Path', 'المسار'], def: 'auto', applyOnly: true,
        items: [['auto', 'Selected path, or a new one', 'المسار المحدد أو مسار جديد'], ['new', 'Always draw a new guide path', 'ارسم مسارًا إرشاديًا جديدًا دائمًا']],
        hint: ['Select the layers, then last a shape layer with a pen path (or a layer with a mask). With no path in the selection, SaaSFlow draws a guide path you can reshape with the Pen tool.',
          'حدّد الطبقات، ثم حدّد أخيرًا طبقة شكل فيها مسار مرسوم بالقلم (أو طبقة فيها ماسك). إذا ما فيه مسار في التحديد، SaaSFlow يرسم لك مسارًا إرشاديًا تقدر تعدّله بأداة القلم.'] },
        { id: 'centerAnchor', type: 'cb', label: ['Centre the anchor point on the path', 'توسيط نقطة الارتكاز على المسار'], def: true, applyOnly: true }, PLAYHEAD],
      c: {
        mode: { ar: 'الحركة', items: ['مرة واحدة', 'تكرار', 'ذهاب وإياب', 'يدوي'] },
        duration: S('المدة', 0.1, 30, 0.05, 's', { vis: function (p) { return p.mode !== 'manual'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, vis: function (p) { return p.mode === 'once' || p.mode === 'pingpong'; } },
        progress: S('التقدّم على المسار', 0, 100, 0.1, '%', { vis: function (p) { return p.mode === 'manual'; },
          hint: ['Keyframe it in After Effects to drive the motion by hand.', 'تقدر تعمل له كي فريم في أفتر إفكتس وتتحكم بالحركة بنفسك.'] }),
        reverse: { ar: 'عكس الاتجاه' },
        orient: { ar: 'الاتجاه مع المسار' },
        angle: S('زاوية إضافية', -180, 180, 1, '°', { vis: function (p) { return p.orient !== false; } }),
        offset: S('الإزاحة على المسار', -100, 100, 0.5, '%'),
        spacing: S('المسافة بين الطبقات', -50, 50, 0.5, '%'),
        delay: S('التأخير بين الطبقات', 0, 2, 0.01, 's', { vis: function (p) { return p.mode !== 'manual'; } }),
        start: START
      }
    },
    // ---------------------------------------------------------------- QUICK FX (one click)
    pulse: {
      sec: 'quick.loops', need: 'layers', preview: 'ui',
      name: ['Pulse', 'النبض'],
      kw: ['pulse heartbeat beat scale pop breathe throb attention button cta', 'نبض نبضة قلب تكبير تنفس لفت انتباه زر'],
      desc: ['A looping pulse: smooth, heartbeat or pop.', 'نبضة متكررة: ناعمة أو كنبض القلب أو قفزة.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'النمط', items: ['ناعم', 'نبض القلب', 'قفزة'] },
        amount: S('قوة التكبير', 0, 100, 0.5, '%'),
        period: S('مدة النبضة', 0.1, 5, 0.05, 's'),
        start: START
      }
    },
    swing: {
      sec: 'quick.loops', need: 'layers', preview: 'ui',
      name: ['Swing', 'التأرجح'],
      kw: ['swing pendulum sway hang hanging sign rock tilt', 'تأرجح بندول تمايل معلق لافتة ميلان'],
      desc: ['Sway like a hanging sign, around any edge.', 'تمايل مثل لافتة معلقة، حول أي طرف.'],
      extras: [PLAYHEAD],
      c: {
        angle: S('الزاوية', 0, 90, 0.5, '°'),
        period: S('مدة الدورة', 0.1, 6, 0.05, 's'),
        decay: S('التخامد', 0, 5, 0.05, ''),
        pivot: { ar: 'نقطة التعليق', items: ['الأعلى', 'المنتصف', 'الأسفل', 'اليسار', 'اليمين'] },
        start: START
      }
    },
    spin: {
      sec: 'quick.loops', need: 'layers', preview: 'ui',
      name: ['Spin', 'الدوران'],
      kw: ['spin rotate turn flip card coin 360 loader spinner', 'دوران لف تدوير قلب بطاقة عملة تحميل'],
      desc: ['Spin non-stop, turn once or flip like a card.', 'دوران مستمر أو لفة واحدة أو قلب مثل البطاقة.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'النمط', items: ['مستمر', 'مرة واحدة', 'قلب أفقي', 'قلب عمودي'] },
        duration: S('مدة الدورة', 0.1, 10, 0.05, 's'),
        turns: S('عدد اللفات', 1, 10, 1, ''),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, vis: function (p) { return p.style !== 'loop'; } },
        repeat: S('التكرار كل (0 = مرة واحدة)', 0, 20, 0.1, 's', { vis: function (p) { return p.style !== 'loop'; } }),
        reverse: { ar: 'عكس الاتجاه' },
        start: START
      }
    },
    blink: {
      sec: 'quick.loops', need: 'layers', preview: 'ui',
      name: ['Blink', 'الوميض'],
      kw: ['blink flash strobe flicker on off alert notification', 'وميض ومضة فلاش ستروب ارتعاش تشغيل إطفاء تنبيه'],
      desc: ['Blink, strobe, or flicker like a faulty light.', 'وميض أو ستروب أو ارتعاش مثل ضوء متقطع.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'النمط', items: ['وميض', 'ستروب', 'ارتعاش'] },
        speed: S('السرعة', 0.1, 20, 0.1, 'Hz'),
        minOpacity: S('أقل شفافية', 0, 100, 1, '%'),
        duration: S('المدة (0 = دائم)', 0, 20, 0.1, 's'),
        start: START
      }
    },
    jelly: {
      sec: 'quick.loops', need: 'layers', preview: 'ui',
      name: ['Jelly', 'الجيلي'],
      kw: ['jelly wobble squash stretch rubber jiggle bouncy', 'جيلي اهتزاز مطاطي ضغط مط هلام ارتجاج'],
      desc: ['A rubbery squash-and-stretch wobble.', 'اهتزاز مطاطي بالضغط والمط.'],
      extras: [PLAYHEAD],
      c: {
        amount: S('القوة', 0, 60, 0.5, '%'),
        frequency: S('التردد', 0.5, 10, 0.1, 'Hz'),
        decay: S('التخامد', 0, 10, 0.1, ''),
        repeat: S('التكرار كل (0 = مرة واحدة)', 0, 20, 0.1, 's'),
        pivot: { ar: 'نقطة الارتكاز', items: ['الأسفل', 'المنتصف'] },
        start: START
      }
    },
    glitch: {
      sec: 'quick.looks', need: 'layers', preview: 'ui',
      name: ['Glitch', 'الجلتش'],
      kw: ['glitch digital distortion error jitter slices noise broken cyber', 'جلتش تشويش رقمي خلل اهتزاز شرائح تقطيع عطل'],
      desc: ['Digital jumps, flicker and sliced distortion.', 'قفزات رقمية ووميض وتقطيع مشوّه.'],
      extras: [PLAYHEAD],
      c: {
        strength: S('القوة', 0, 200, 1, 'px'),
        frequency: S('عدد المرات في الثانية', 0.1, 10, 0.1, ''),
        length: S('مدة كل خلل', 0.02, 2, 0.01, 's'),
        slices: { ar: 'تقطيع إلى شرائح' },
        seed: S('البذرة', 1, 100, 1, ''),
        start: START
      }
    },
    neon: {
      sec: 'quick.looks', need: 'layers', preview: 'ui',
      name: ['Neon', 'النيون'],
      kw: ['neon glow light tube sign bright outline flicker', 'نيون توهج ضوء أنبوب لافتة مضيء ارتعاش'],
      desc: ['A glowing neon tube, with an optional pulse and flicker.', 'توهج مثل أنبوب النيون، مع نبض وارتعاش اختياريين.'],
      c: {
        color: { ar: 'لون التوهج' },
        intensity: S('الشدة', 0, 100, 1, '%'),
        radius: S('انتشار التوهج', 0, 200, 1, 'px'),
        pulse: S('النبض', 0, 100, 1, '%'),
        flicker: { ar: 'ارتعاش مثل الأنبوب المعطوب' }
      }
    },
    shine: {
      sec: 'quick.looks', need: 'layers', preview: 'ui',
      name: ['Shine', 'اللمعة'],
      kw: ['shine gloss sweep light reflection shimmer glint sheen button', 'لمعة لمعان بريق انعكاس ضوء مسح زر'],
      desc: ['A light sweep glides across the layer every few seconds.', 'لمعة ضوء تعبر الطبقة كل بضع ثوانٍ.'],
      extras: [PLAYHEAD],
      c: {
        color: { ar: 'لون اللمعة' },
        angle: S('الزاوية', -75, 75, 1, '°'),
        width: S('العرض', 5, 400, 1, 'px'),
        intensity: S('الشدة', 0, 200, 1, ''),
        duration: S('مدة العبور', 0.1, 5, 0.05, 's'),
        repeat: S('التكرار كل (0 = مرة واحدة)', 0, 20, 0.1, 's'),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        start: START
      }
    },
    // ---------------------------------------------------------------- TRANSITIONS
    wipeReveal: {
      sec: 'trans.wipes', need: 'layers', preview: 'reveal',
      name: ['Wipe Reveal', 'كشف بالمسح'],
      kw: ['wipe reveal mask linear block transition', 'مسح كشف قناع انتقال كتلة'],
      desc: ['Reveal any layer with a soft wipe or a colour block.', 'اكشف أي طبقة بمسح ناعم أو بكتلة لونية.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'النمط', items: ['مسح', 'كتلة لونية'] },
        direction: { ar: 'الاتجاه', ui: 'chips', items: DIR4_AR, auto: true },
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        duration: S('المدة', 0.1, 5, 0.05, 's'),
        softness: S('النعومة', 0, 200, 1, 'px', { vis: function (p) { return p.style === 'wipe'; } }),
        color: { ar: 'اللون', vis: function (p) { return p.style === 'block'; } },
        start: START
      }
    },
    gradientReveal: {
      sec: 'trans.wipes', need: 'layers', preview: 'text',
      name: ['Gradient Reveal', 'كشف متدرج'],
      kw: ['gradient reveal feather glow edge transition', 'كشف متدرج حافة توهج انتقال'],
      desc: ['A soft sweep with a glowing two-colour edge.', 'كشف ناعم بحافة متوهجة بلونين.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        angle: S('الزاوية', 0, 360, 1, '°', { rtlFlip: true }),
        softness: S('النعومة', 2, 100, 1, '%'),
        duration: S('المدة', 0.1, 5, 0.05, 's'),
        blur: S('الضبابية', 0, 50, 0.5, 'px'),
        tint: { ar: 'وهج لوني' },
        color1: { ar: 'اللون ١', vis: function (p) { return !!p.tint; } },
        color2: { ar: 'اللون ٢', vis: function (p) { return !!p.tint; } },
        start: START
      }
    },
    pixelWipe: {
      sec: 'trans.digital', need: 'layers', preview: 'reveal',
      name: ['Pixel Wipe', 'مسح بكسلي'],
      kw: ['pixel wipe digital glitch blocks mosaic transition', 'بكسل بكسلات مسح رقمي مربعات فسيفساء انتقال'],
      desc: ['A pixelated wipe with a ragged, glowing edge.', 'مسح بكسلي بحافة متعرجة ومضيئة.'],
      extras: [PLAYHEAD],
      c: {
        direction: { ar: 'الاتجاه', ui: 'chips', items: DIR4_AR, auto: true },
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        duration: S('المدة', 0.1, 5, 0.05, 's'),
        pixels: S('عدد الصفوف', 1, 60, 1, ''),
        ragged: S('تعرّج الحافة', 0, 100, 1, '%'),
        softness: S('عرض الحافة', 0, 100, 1, '%'),
        color: { ar: 'لون الحافة' },
        seed: S('البذرة', 1, 100, 1, ''),
        start: START
      }
    },
    shapeReveal: {
      sec: 'trans.mask', need: 'layers', preview: 'reveal',
      name: ['Shape Reveal', 'كشف بالأشكال'],
      kw: ['shape reveal mask transition circle iris box diamond star clock wipe split blinds', 'كشف أشكال ماسك قناع انتقال دائرة مربع معين نجمة ساعة انقسام ستائر'],
      desc: ['Reveal layers through an opening circle, star, clock, blinds and more.', 'اكشف الطبقات عبر دائرة أو نجمة أو ساعة أو ستائر تنفتح.'],
      extras: [PLAYHEAD],
      c: {
        shape: { ar: 'الشكل', ui: 'chips', items: ['دائرة', 'مربع', 'معيّن', 'انقسام أفقي', 'انقسام عمودي', 'ستائر', 'ساعة', 'نجمة'] },
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        duration: S('المدة', 0.1, 5, 0.05, 's'),
        centerX: S('المركز أفقيًا', 0, 100, 1, '%'),
        centerY: S('المركز عموديًا', 0, 100, 1, '%'),
        rotation: S('الدوران', -180, 180, 1, '°', { vis: function (p) { return p.shape !== 'circle'; } }),
        count: S('عدد الشرائح', 1, 40, 1, '', { vis: function (p) { return p.shape === 'blinds'; } }),
        points: S('عدد رؤوس النجمة', 3, 16, 1, '', { vis: function (p) { return p.shape === 'star'; } }),
        feather: S('نعومة الحواف', 0, 200, 1, 'px'),
        start: START
      }
    },
    pixelate: {
      sec: 'trans.digital', need: 'layers', preview: 'reveal',
      name: ['Pixelate', 'البكسلة'],
      kw: ['pixelate pixel pixels mosaic 8-bit 8bit blocks retro digital transition', 'بكسلة بكسل بكسلات فسيفساء مربعات ريترو رقمي انتقال'],
      desc: ['Build a layer up from big pixels, or break it down into them.', 'أظهر الطبقة من بكسلات كبيرة أو فكّكها إليها.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        duration: S('المدة', 0.1, 5, 0.05, 's'),
        size: S('حجم البكسل', 2, 400, 1, 'px'),
        steps: S('عدد الخطوات (0 = ناعم)', 0, 20, 1, ''),
        fade: { ar: 'تلاشي مع البكسلة' },
        start: START
      }
    },
    // ---------------------------------------------------------------- INTERACTION
    cursor: {
      sec: 'ui.pointer', need: 'layers', preview: 'ui',
      name: ['Cursor', 'مؤشر الفأرة'],
      kw: ['mouse pointer click cursor hand tap demo', 'ماوس فأرة مؤشر نقر ضغط يد'],
      desc: ['An animated cursor that travels to your layers and clicks them.', 'مؤشر متحرك ينتقل إلى طبقاتك وينقر عليها.'],
      extras: [PLAYHEAD],
      c: {
        style: { ar: 'الشكل', items: ['سهم', 'يد', 'تلقائي'] },
        moveTime: S('زمن الحركة', 0.1, 3, 0.05, 's'),
        holdTime: S('زمن التوقف', 0, 5, 0.05, 's'),
        arc: S('انحناء المسار', 0, 100, 1, '%'),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        size: S('الحجم', 20, 300, 1, '%'),
        click: { ar: 'نقرة' },
        ripple: { ar: 'تموّج عند النقر' },
        color: { ar: 'لون المؤشر' },
        rippleColor: { ar: 'لون التموّج', vis: function (p) { return !!p.ripple; } },
        startPoint: { ar: 'نقطة البداية', def: [0.82, 0.86] },
        start: START
      }
    },
    hover: {
      sec: 'ui.pointer', need: 'layers', preview: 'ui', pointer: true,
      name: ['Hover', 'التمرير'],
      kw: ['hover proximity magnetic scale tilt mouse over', 'تمرير اقتراب مغناطيسي تكبير ميل'],
      desc: ['Layers grow, tilt or move when the cursor gets close.', 'تكبر الطبقات أو تميل أو تتحرك عند اقتراب المؤشر.'],
      c: {
        mode: { ar: 'التحكم', items: ['المؤشر', 'يدوي', 'تلقائي بالوقت'],
          hint: ['With no SaaSFlow cursor in the comp, Timed hovers in and out by itself.', 'إذا لم يوجد مؤشر SaaSFlow في الكومب، فإن «تلقائي بالوقت» يُظهر التمرير ويخفيه تلقائيًا.'] },
        animScale: { ar: 'تحريك الحجم' },
        animRotation: { ar: 'تحريك الدوران' },
        animPosition: { ar: 'تحريك الموضع' },
        move: { ar: 'اتجاه الحركة', items: ['نحو المؤشر', 'بعيدًا عنه', 'للأعلى'], vis: function (p) { return !!p.animPosition; } },
        radius: S('نصف قطر التأثير', 10, 1000, 5, 'px'),
        scale: S('التكبير', 0, 100, 1, '%', { vis: function (p) { return !!p.animScale; } }),
        angle: S('زاوية الميل', -45, 45, 0.5, '°', { vis: function (p) { return !!p.animRotation; } }),
        distance: S('المسافة', 0, 200, 1, 'px', { vis: function (p) { return !!p.animPosition; } }),
        smooth: S('النعومة', 0, 1, 0.01, 's'),
        amount: S('المقدار', 0, 100, 1, '%', { vis: function (p) { return p.mode === 'manual'; } }),
        at: S('يبدأ بعد', 0, 10, 0.05, 's', { vis: function (p) { return p.mode === 'timed'; } }),
        hold: S('مدة البقاء', 0, 10, 0.05, 's', { vis: function (p) { return p.mode === 'timed'; } }),
        easeTime: S('مدة الانتقال', 0.05, 3, 0.05, 's', { vis: function (p) { return p.mode === 'timed'; } })
      }
    },
    smartZoom: {
      sec: 'cam.moves', need: 'layers', preview: 'ui',
      name: ['Smart Zoom', 'تكبير ذكي'],
      kw: ['zoom camera focus push in punch magnify', 'تكبير تقريب كاميرا تركيز زوم'],
      desc: ['Zoom into any point of a screen and back out.', 'تكبير إلى أي نقطة في الشاشة ثم العودة.'],
      extras: [PLAYHEAD],
      c: {
        zoom: S('التكبير', 100, 600, 1, '%'),
        focus: { ar: 'نقطة التركيز', def: null },
        mode: { ar: 'الوضع', items: ['دخول وخروج', 'دخول فقط'] },
        inDur: S('مدة الدخول', 0.05, 5, 0.05, 's'),
        hold: S('التوقف', 0, 10, 0.05, 's', { vis: function (p) { return p.mode === 'inout'; } }),
        outDur: S('مدة الخروج', 0.05, 5, 0.05, 's', { vis: function (p) { return p.mode === 'inout'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        centerFocus: { ar: 'توسيط نقطة التركيز' },
        start: START
      }
    },
    spotlight: {
      sec: 'ui.focus', need: 'layers', preview: 'ui',
      name: ['Spotlight', 'تسليط الضوء'],
      kw: ['spotlight focus highlight dim blur emphasis', 'تسليط ضوء تركيز إبراز تعتيم تمويه'],
      desc: ['Dim and blur everything except the layers you pick.', 'عتّم وموّه كل شيء ما عدا الطبقات التي تختارها.'],
      extras: [PLAYHEAD],
      c: {
        dim: S('التعتيم', 0, 100, 1, '%'),
        color: { ar: 'لون التعتيم' },
        blur: S('تمويه الخلفية', 0, 100, 1, 'px'),
        padding: S('الهامش', 0, 200, 1, 'px'),
        roundness: S('الاستدارة', 0, 200, 1, 'px'),
        feather: S('نعومة الحواف', 0, 200, 1, 'px'),
        mode: { ar: 'الوضع', items: MODE_AR },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR },
        duration: S('المدة', 0.1, 3, 0.05, 's'),
        start: START
      }
    },
    // ---------------------------------------------------------------- APPEARANCE
    glass: {
      sec: 'look.glass', need: 'layers', preview: 'ui',
      name: ['Glass', 'الزجاج'],
      kw: ['frosted glass glassmorphism blur card background', 'زجاج ضبابي زجاجي بطاقة خلفية تمويه'],
      desc: ['A frosted-glass card behind any layer.', 'بطاقة زجاجية ضبابية خلف أي طبقة.'],
      c: {
        blur: S('الضبابية', 0, 200, 1, 'px'),
        tint: { ar: 'لون الزجاج' },
        tintOpacity: S('كثافة اللون', 0, 100, 1, '%'),
        border: S('وضوح الإطار', 0, 100, 1, '%'),
        borderWidth: S('سماكة الإطار', 0, 20, 0.5, 'px'),
        borderColor: { ar: 'لون الإطار' },
        roundness: S('الاستدارة', 0, 200, 1, 'px'),
        padding: S('الهامش', 0, 200, 1, 'px')
      }
    },
    gradient: {
      sec: 'look.color', need: 'layers', preview: 'ui',
      name: ['Gradient', 'التدرج اللوني'],
      kw: ['gradient fill color linear radial ramp', 'تدرج ألوان تعبئة لون خطي دائري'],
      desc: ['Fill text or shapes with a linear or radial gradient.', 'املأ النصوص أو الأشكال بتدرج خطي أو دائري.'],
      c: {
        color1: { ar: 'اللون ١' },
        color2: { ar: 'اللون ٢' },
        angle: S('الزاوية', 0, 360, 1, '°'),
        speed: S('سرعة الدوران', -360, 360, 1, '°/s'),
        shape: { ar: 'الشكل', items: ['خطي', 'دائري'] },
        spread: S('الانتشار', 10, 300, 1, '%'),
        blend: S('المزج مع الأصل', 0, 100, 1, '%')
      }
    },
    shadow: {
      sec: 'look.shadow', need: 'layers', preview: 'ui',
      name: ['Shadow', 'الظل'],
      kw: ['drop shadow depth elevation soft', 'ظل عمق ارتفاع ناعم'],
      desc: ['A soft, realistic two-layer shadow.', 'ظل واقعي ناعم من طبقتين.'],
      c: {
        color: { ar: 'اللون' },
        opacity: S('الكثافة', 0, 100, 1, '%'),
        angle: S('الزاوية', 0, 360, 1, '°'),
        distance: S('المسافة', 0, 200, 1, 'px'),
        softness: S('النعومة', 0, 300, 1, 'px'),
        ambient: S('الظل المحيط', 0, 100, 1, '%')
      }
    },
    // ---------------------------------------------------------------- UTILITIES
    smartEase: {
      sec: 'keys.curves', need: 'keys', preview: 'ease', action: 'ease',
      name: ['Smart Ease', 'التنعيم الذكي'],
      kw: ['ease easing curve bezier speed graph velocity keyframes', 'تنعيم منحنى سرعة بيزيه مفاتيح'],
      desc: ['Shape the speed of selected keyframes with a bezier curve.', 'تحكّم بسرعة المفاتيح المحددة بمنحنى بيزيه.'],
      c: {}
    },
    loop: {
      sec: 'keys.utils', need: 'keys', preview: 'loop',
      name: ['Loop', 'التكرار'],
      kw: ['loop repeat cycle pingpong keyframes', 'تكرار حلقة دوري ذهاب إياب مفاتيح'],
      desc: ['Loop keyframes: cycle, ping-pong, offset or continue.', 'كرّر المفاتيح: دوريًا أو ذهابًا وإيابًا أو تراكميًا.'],
      c: {
        type: { ar: 'النوع', items: ['دوري', 'ذهاب وإياب', 'تراكمي', 'استمرار'] },
        side: { ar: 'الجهة', items: ['بعد المفاتيح', 'قبل المفاتيح', 'الجهتين'] },
        keys: S('عدد المفاتيح (0 = الكل)', 0, 20, 1, '')
      }
    },
    anchor: {
      sec: 'util.layout', need: 'layers', preview: 'anchor', action: 'anchor',
      name: ['Anchor Point', 'نقطة الارتكاز'],
      kw: ['anchor point pivot center origin', 'نقطة ارتكاز محور مركز أصل'],
      desc: ['Move the anchor point without moving the layer.', 'انقل نقطة الارتكاز دون أن تتحرك الطبقة.'],
      c: {}
    }
  };

  // groups (the chips on the home screen) and the sections inside them, in display order
  var GROUPS = ['text', 'animate', 'quick', 'camera', 'transitions', 'look', 'grid', 'ui', 'gen', 'data', 'keys', 'track', 'audio', '3d', 'util'];
  var SECTIONS = [
    ['text.animators', 'Text Animators', 'محرّكات النص'], ['text.typing', 'Typing & Code', 'الكتابة والترميز'],
    ['text.numbers', 'Numbers & Time', 'الأرقام والوقت'], ['text.reveals', 'Text Reveals', 'إظهار النص'],
    ['text.highlight', 'Highlights & Boxes', 'التمييز والإطارات'], ['text.arabic', 'Arabic Type', 'الخط العربي'],
    ['text.letters', 'Letters & Paths', 'الحروف والمسارات'],
    ['anim.entrance', 'Entrances', 'الدخول والخروج'], ['anim.loops', 'Loops', 'الحركات المتكررة'],
    ['anim.paths', 'Paths & Trails', 'المسارات والأثر'], ['anim.physics', 'Physics', 'الفيزياء'],
    ['quick.loops', 'Loop FX', 'مؤثرات متكررة'], ['quick.attention', 'Attention', 'لفت الانتباه'], ['quick.looks', 'Look FX', 'مؤثرات المظهر'],
    ['cam.shake', 'Camera Shake', 'اهتزاز الكاميرا'], ['cam.moves', 'Camera Moves', 'حركات الكاميرا'], ['cam.lens', 'Lens & Frame', 'العدسة والإطار'],
    ['trans.wipes', 'Wipes', 'المسح'], ['trans.digital', 'Pixel & Digital', 'البكسل والرقمي'], ['trans.mask', 'Mask & Shape', 'الأقنعة والأشكال'],
    ['trans.light', 'Light & Blur', 'الضوء والبلور'], ['trans.3d', '3D Transitions', 'انتقالات ثلاثية الأبعاد'],
    ['look.glow', 'Glow & Light', 'التوهج والإضاءة'], ['look.shadow', 'Shadows & Depth', 'الظلال والعمق'], ['look.reflect', 'Reflections', 'الانعكاس'],
    ['look.glass', 'Glass & Materials', 'الزجاج والخامات'], ['look.outline', 'Outlines', 'الحدود'], ['look.color', 'Gradients & Color', 'التدرجات والألوان'],
    ['look.stylize', 'Stylize', 'الأنماط الفنية'], ['look.blur', 'Blur & Focus', 'البلور والتركيز'], ['look.warp', 'Warp', 'التشويه'],
    ['look.optics', 'Mirrors & Optics', 'المرايا والعدسات'],
    ['grid.carousel', 'Carousels & Sliders', 'الكاروسيل والسلايدر'], ['grid.builder', 'Grid Builder', 'بناء الشبكات'], ['grid.layouts', 'Layouts', 'التخطيطات'],
    ['ui.pointer', 'Cursor & Touch', 'المؤشر واللمس'], ['ui.focus', 'Focus', 'التركيز'], ['ui.controls', 'UI Controls', 'عناصر التحكم'],
    ['ui.feedback', 'Feedback', 'التنبيهات والتفاعل'],
    ['gen.bursts', 'Bursts', 'الانفجارات'], ['gen.bg', 'Backgrounds', 'الخلفيات'], ['gen.annot', 'Annotations', 'التعليقات التوضيحية'],
    ['gen.shapes', 'Shapes', 'الأشكال'],
    ['data.charts', 'Charts', 'المخططات'], ['data.info', 'Infographics', 'الإنفوجرافيك'],
    ['keys.curves', 'Curves', 'المنحنيات'], ['keys.physics', 'Physics Keys', 'مفاتيح فيزيائية'], ['keys.timing', 'Timing', 'التوقيت'],
    ['keys.utils', 'Keyframe Utilities', 'أدوات المفاتيح'],
    ['track.trackers', 'Trackers', 'أدوات التتبع'], ['track.data', 'Track Data', 'استخدام بيانات التتبع'],
    ['audio.library', 'Sound Library', 'مكتبة الأصوات'], ['audio.fx', 'Audio Effects', 'مؤثرات صوتية'], ['audio.react', 'Audio Reactive', 'التفاعل مع الصوت'],
    ['3d.objects', '3D Objects', 'مجسمات ثلاثية الأبعاد'], ['3d.scene', '3D Scene', 'المشهد ثلاثي الأبعاد'],
    ['util.layout', 'Layout', 'التخطيط والمحاذاة'], ['util.layers', 'Layers', 'الطبقات'], ['util.fxstack', 'Effect Stack', 'ترتيب التأثيرات'],
    ['util.export', 'Export', 'التصدير'], ['util.check', 'Diagnostics', 'الفحص والتشخيص']
  ];
  var SEC_NAME = {};
  SECTIONS.forEach(function (s) { SEC_NAME[s[0]] = [s[1], s[2]]; });
  // the group of a section: its id starts with the group's id, or a short form of it
  var SEC_GROUP = { anim: 'animate', cam: 'camera', trans: 'transitions' };
  function groupOfSec(sec) { var p = String(sec || '').split('.')[0]; return SEC_GROUP.hasOwnProperty(p) ? SEC_GROUP[p] : p; }

  // more tools register from js/tools/*.js: SF.tools.add({ id: meta, ... }); meta.icon is the icon's SVG body
  function add(more) {
    for (var id in more) {
      if (!more.hasOwnProperty(id)) { continue; }
      META[id] = more[id];
      if (more[id].icon && SF.icons) { SF.icons.names[id] = more[id].icon; }
    }
  }
  // order: section by section, tools in the order they were registered; every tool gets its group as cat
  var ORDER_LIST = [];
  // the tools that work in Premiere Pro: it has no expressions, layers, cameras or After Effects effects, so the
  // panel there keeps only what its own host script does (jsx/ppro.jsx, from src/ppro.jsx)
  var PPRO = ['elasticEnd', 'soundLibrary', 'soundDesigner', 'pulse', 'swing', 'spin', 'blink', 'jelly', 'shake', 'bounce', 'autoInOut', 'float',
    'uiSequence', 'camShake', 'handheld', 'earthquake', 'impactShake', 'smartZoom', 'kenBurns', 'overshoot', 'bounceKeys', 'springKeys', 'reverseKeys',
    'stopMotion', 'loop', 'smartEase', 'mathEase', 'squashStretch', 'retime', 'mirrorKeys', 'staggerKeys', 'alignKeys', 'randomKeys', 'reduceKeys', 'keyType',
    'textAnim', 'textPro', 'textWave', 'cinematicTitle', 'typing', 'scrambleText', 'wordRotator', 'counter', 'timer', 'textMaskSlide', 'textSoftWipe',
    'textHighlight', 'textUnderline', 'textBox', 'wordColor', 'kashida', 'harakat', 'arabicDigits', 'exploder',
    'selfCheck'];
  // the text tools there: the panel draws them into pictures (js/tools/pptext.js)
  var PP_TEXT = ['In Premiere Pro the panel draws it with your text, size, place, color and font as a clip of pictures (PNG, clear background) and puts it at the playhead on a free video track above your clips. To change it, change the settings and add it again.',
    'في بريمير برو ترسم اللوحة الحركة بنصك وحجمه ومكانه ولونه وخطه كمقطع من الصور (PNG بخلفية شفافة) وتضعه عند مؤشر الوقت على مسار فيديو فارغ فوق مقاطعك. لتغييره عدّل الإعدادات وأضفه مرة ثانية.'];
  // settings Premiere Pro has nothing for (motion blur of the shakes, the earthquake's dust)
  // and the key tools' settings for selected keys (Premiere Pro does not tell a script which keys are selected: they all are)
  var PP_HIDE = { camShake: ['blur'], handheld: ['blur'], earthquake: ['blur', 'dust'], impactShake: ['blur'], retime: ['ripple'], mirrorKeys: ['push'],
    staggerKeys: ['what'], reduceKeys: ['smooth'], keyType: ['side'] };
  // the key tools as they work in Premiere Pro
  var PP_DESC = {
    smartEase: ['Draw the speed between keyframes on a value or speed graph, or pick one of almost fifty ready curves, keep favourites and save and share your own. In Premiere Pro it works on every keyframe of the selected clips’ Motion and Opacity, writes the curve as keyframes (one a frame) and can read a curve back from your keys. Apply again to change it; Remove puts your keys back.',
      'ارسم السرعة بين المفاتيح على جراف القيمة أو السرعة، أو اختر من قرابة خمسين منحنى جاهز، واحفظ المفضلة وشارك منحنياتك. في بريمير برو تعمل على كل مفاتيح Motion والشفافية في المقاطع المحددة، وتكتب المنحنى كمفاتيح (مفتاح لكل إطار)، وتقدر تقرأ المنحنى من مفاتيحك. طبّق مرة أخرى لتغييره، وزر الإزالة يرجّع مفاتيحك.'],
    mathEase: ['Curves a bezier handle cannot draw: elastic, bounce, back, spring, steps and smoother-step, between the keys of the selected clips (every segment, the first or the last). The curve is written as keyframes, one a frame; apply again to change it, Remove puts your keys back.',
      'منحنيات لا يرسمها مقبض البيزيه: مطاطي، ارتداد، تجاوز، زنبرك، خطوات وتنعيم فائق، بين مفاتيح المقاطع المحددة (كل جزء أو الجزء الأول أو الأخير). يُكتب المنحنى كمفاتيح، مفتاح لكل إطار؛ طبّق مرة أخرى لتغييره، وزر الإزالة يرجّع مفاتيحك.'],
    squashStretch: ['The clip stretches along its motion while its Position moves fast and squashes when it stops, keeping its volume. Animate Position with keyframes first; the stretch is written on Scale and Scale Width (Uniform Scale goes off).',
      'المقطع يتمدد باتجاه حركته حين يتحرك موضعه بسرعة وينضغط عند التوقف، مع الحفاظ على حجمه. حرّك الموضع (Position) بالمفاتيح أولاً؛ يُكتب التمدد على Scale و Scale Width (ويُطفأ Uniform Scale).'],
    retime: ['Makes the keyframes of the selected clips faster or slower by a percentage, around the first key, the last key, the playhead or the centre. Every key of the clips’ Motion and Opacity moves (Premiere Pro does not tell a script which keys are selected).',
      'تسرّع أو تبطّئ مفاتيح المقاطع المحددة بنسبة مئوية، حول أول مفتاح أو آخر مفتاح أو مؤشر الوقت أو المنتصف. تتحرك كل مفاتيح Motion والشفافية في المقاطع (بريمير برو لا يخبر السكربت بالمفاتيح المحددة).'],
    mirrorKeys: ['Adds the way back: a reversed copy of the clip’s keys after them, with a hold in between. One click turns an intro into an intro and outro.',
      'تضيف طريق العودة: نسخة معكوسة من مفاتيح المقطع بعدها مع توقف بينهما. بنقرة واحدة تصبح حركة الدخول دخولًا وخروجًا.'],
    staggerKeys: ['Offsets the keys of each selected clip by a few frames so they start one after another: in selection order, top track to bottom, from the centre or at random, evenly or bunched up. With one clip, its animated settings take turns.',
      'تزيح مفاتيح كل مقطع محدد بعدد إطارات لتبدأ واحدًا بعد الآخر: حسب ترتيب التحديد، من المسار الأعلى للأسفل، من المنتصف أو عشوائيًا، بتوزيع متساوٍ أو متقارب. مع مقطع واحد تتناوب إعداداته المتحركة.'],
    alignKeys: ['Moves the keys of the selected clips so they start (or end) at the playhead, the clip’s start or end, or the start of the sequence, together or each setting on its own.',
      'تنقل مفاتيح المقاطع المحددة لتبدأ (أو تنتهي) عند مؤشر الوقت أو بداية المقطع أو نهايته أو بداية التسلسل، معًا أو كل إعداد لوحده.'],
    randomKeys: ['Shifts keys by a random few frames and nudges their values, per clip or per key, for an organic, less mechanical feel. The seed gives the same result again.',
      'تزيح المفاتيح بعدد عشوائي من الإطارات وتغيّر قيمها قليلًا، لكل مقطع أو لكل مفتاح، لحركة طبيعية أقل آلية. نفس البذرة تعطي نفس النتيجة.'],
    reduceKeys: ['Removes the keys the motion does not need (within a tolerance). Great after the tools that write a key every frame.',
      'تحذف المفاتيح غير الضرورية للحركة (ضمن نسبة سماح). مفيدة بعد الأدوات التي تكتب مفتاحًا لكل إطار.'],
    keyType: ['Gives the motion between the keys of the selected clips a type: linear, eased (bezier), smooth (auto or continuous), hold, or roving at one speed, or makes Position’s path straight or curved. It is written as keyframes, one a frame; Remove puts your keys back.',
      'تعطي الحركة بين مفاتيح المقاطع المحددة نوعًا: خطي، أو تنعيم في البداية والنهاية (بيزيه)، أو انسيابي (تلقائي أو مستمر)، أو ثابت (Hold)، أو بسرعة واحدة (Roving)، أو تجعل مسار الموضع مستقيمًا أو منحنيًا. تُكتب الحركة كمفاتيح، مفتاح لكل إطار، وزر الإزالة يرجّع مفاتيحك.']
  };
  // the dropdown words of the key tools in Premiere Pro
  var PP_ITEMS = {
    alignKeys: { to: [['Playhead', 'Clip Start', 'Clip End', 'Sequence Start'], ['مؤشر الوقت', 'بداية المقطع', 'نهاية المقطع', 'بداية التسلسل']],
      edge: [['First Key', 'Last Key'], ['أول مفتاح', 'آخر مفتاح']] },
    randomKeys: { mode: [['Per Clip', 'Per Key'], ['لكل مقطع', 'لكل مفتاح']] },
    staggerKeys: { order: [['Selection', 'Top Track First', 'Bottom Track First', 'Center Out', 'Random'], ['ترتيب التحديد', 'المسار الأعلى أولاً', 'المسار الأسفل أولاً', 'من المنتصف', 'عشوائي']] }
  };
  function ppWords(v) {
    if (!Array.isArray(v)) { return v; }
    return [String(v[0] || '').replace(/\bcompositions?\b/g, 'sequence').replace(/\bcomps?\b/g, 'sequence').replace(/\blayers\b/g, 'clips').replace(/\blayer\b/g, 'clip')
      .replace(/\bLayers\b/g, 'Clips').replace(/\bLayer\b/g, 'Clip'),
      String(v[1] || '').replace(/التركيبة/g, 'التسلسل').replace(/تركيبة/g, 'تسلسل').replace(/الطبقات/g, 'المقاطع').replace(/الطبقة/g, 'المقطع')
      .replace(/طبقات/g, 'مقاطع').replace(/طبقة/g, 'مقطع')];
  }
  function ppro() { return !!(window.SF && window.SF.host && window.SF.host.app === 'PPRO'); }
  var ppDone = false;
  // Premiere Pro words where After Effects ones would be wrong; Elastic End writes its keys in one go there
  function pproAdjust() {
    if (ppDone) { return; }
    ppDone = true;
    var D = window.SF_DEFS || {}, E = META.elasticEnd, L = META.soundLibrary, G = META.soundDesigner;
    if (E) {
      E.action = true;
      E.runLabel = ['Write Keyframes', 'اكتب المفاتيح'];
      E.desc = ['At the end of the move the clip runs past its key by the strength you set (a share of the move: 20% is a fifth of the way) and settles back in shrinking swings, or rebounds off the key like a ball. In Premiere Pro it works on the selected clips’ keyed Motion settings (Position, Scale, Rotation, Anchor Point) and writes the settle as keyframes, one a frame. Apply again to change it: it starts from your own keys. Apply at 0% strength to take it off.',
        'في نهاية الحركة يتجاوز المقطع مفتاحه بالقوة التي تحددها (نسبة من مسافة الحركة: 20% تعني خُمس المسافة) ثم يرجع ويستقر بتذبذبات تصغر، أو يرتد عن المفتاح مثل كرة. في بريمير برو تعمل على إعدادات Motion التي فيها مفاتيح في المقاطع المحددة (الموضع والحجم والدوران ونقطة الارتكاز)، وتكتب الاستقرار كمفاتيح، مفتاح لكل إطار. طبّقها مرة أخرى لتغييرها: تبدأ من مفاتيحك الأصلية. وطبّقها بقوة 0% لإزالتها.'];
    }
    if (L) {
      L.runLabel = ['Add to Sequence', 'أضف إلى التسلسل'];
      L.desc = ['Original sound effects that come with SaaSFlow, or your own folder: search, listen with real waves, and add the sound at the playhead, at the start of the selected clips or at each sequence marker, on the first free audio track.',
        'مؤثرات صوتية أصلية تأتي مع SaaSFlow، أو مجلدك الخاص: ابحث واستمع مع موجات حقيقية، وأضف الصوت عند مؤشر الوقت أو بداية المقاطع المحددة أو عند كل علامة في التسلسل، على أول مسار صوت فارغ.'];
    }
    if (G) {
      G.desc = ['Make your own sound effect: choose a kind, shape its length, pitch, brightness, punch and tail, and hear it as you go. It is saved as a WAV next to your project and added to the sequence on the first free audio track.',
        'اصنع مؤثرك الصوتي الخاص: اختر النوع وشكّل مدته وحدته وسطوعه وقوته وصداه واستمع له مباشرة. يُحفظ كملف WAV بجانب مشروعك ويُضاف إلى التسلسل على أول مسار صوت فارغ.'];
    }
    PPRO.forEach(function (id) {
      var m = META[id];
      if (!m || id === 'soundLibrary' || id === 'soundDesigner' || id === 'selfCheck') { return; }
      if (SF.ppText && SF.ppText.on(id)) {
        var d0 = ppWords(m.desc);
        m.action = true; m.ppUndo = false; m.need = 'comp'; m.prepare = SF.ppText.prepare;
        m.runLabel = ['Add to Sequence', 'أضف إلى التسلسل'];
        m.desc = [String(d0[0]).replace(/\s*With nothing selected it makes a new text clip\./, '') + ' ' + PP_TEXT[0],
          String(d0[1]).replace(/\s*بدون تحديد ينشئ مقطع نص جديدة\./, '').replace(/\s*بدون تحديد ينشئ طبقة نص جديدة\./, '') + ' ' + PP_TEXT[1]];
        // the playhead is where the clip goes; Premiere Pro blends the pictures itself
        m.extras = (m.extras || []).filter(function (x) { return x.id !== 'atPlayhead' && x.id !== 'blend'; }).concat(SF.ppText.extras(id));
        PP_HIDE[id] = (PP_HIDE[id] || []).concat(['start']);
        return;
      }
      m.action = m.action || true;
      m.ppUndo = true;
      if (PP_DESC[id]) { m.desc = PP_DESC[id]; }
      else if (id !== 'elasticEnd') { m.desc = ppWords(m.desc); }
      Object.keys(PP_ITEMS[id] || {}).forEach(function (k) {
        var w = PP_ITEMS[id][k], x = m.c && m.c[k];
        ((D[id] || {}).controls || []).forEach(function (c) { if (c[0] === k && c[3] && c[3].items && c[3].items.length === w[0].length) { c[3].items = w[0].slice(); } });
        if (Array.isArray(x)) { m.c[k] = [x[0], w[1].slice()]; }
        else if (x && typeof x === 'object') { m.c[k] = Object.assign({}, x, { items: w[1].slice() }); }
        else { m.c = m.c || {}; m.c[k] = { ar: typeof x === 'string' ? x : undefined, items: w[1].slice() }; }
      });
      if (m.need === 'none') {
        m.need = 'layers';
        m.desc = [m.desc[0] + ' In Premiere Pro it works on the selected clips.', m.desc[1] + ' في بريمير برو يعمل على المقاطع المحددة.'];
      }
      Object.keys(m.c || {}).forEach(function (k) { var x = m.c[k]; if (x && typeof x === 'object' && !Array.isArray(x) && x.hint) { x.hint = ppWords(x.hint); } });
    });
    if (META.selfCheck) {
      META.selfCheck.desc = ['Runs every Premiere Pro tool of the panel on a test card, each in its own sequence, and saves three pictures of each and a report in Documents/SaaSFlow Premiere Check. Send that folder to check the tools on your machine. Clean takes the test sequences away.',
        'يشغّل كل أداة من أدوات بريمير في اللوحة على بطاقة اختبار، كل أداة في تسلسل خاص بها، ويحفظ ثلاث صور لكل أداة وتقريرًا في مجلد Documents/SaaSFlow Premiere Check. أرسل هذا المجلد لنفحص الأدوات على جهازك. زر التنظيف يحذف تسلسلات الاختبار.'];
    }
    [L, G].forEach(function (m) { if (m && m.c && m.c.at) { m.c.at = Object.assign({}, m.c.at, { items: ['عند مؤشر الوقت', 'بداية المقاطع المحددة', 'عند كل علامة في التسلسل'] }); } });
    ['soundLibrary', 'soundDesigner'].forEach(function (id) {
      ((D[id] || {}).controls || []).forEach(function (c) { if (c[0] === 'at' && c[3]) { c[3].items = ['Playhead', 'Start of Selected Clips', 'Each Sequence Marker']; } });
    });
  }
  function finalize() {
    ORDER_LIST.length = 0;
    var bySec = {}, pp = ppro();
    if (pp) { pproAdjust(); }
    Object.keys(META).forEach(function (id) {
      var m = META[id];
      if (!m.sec || !SEC_NAME[m.sec]) { if (window.console) { console.warn('[SaaSFlow] tool without a section:', id); } return; }
      if (!(window.SF_DEFS || {})[id]) { if (window.console) { console.warn('[SaaSFlow] tool missing from the host script:', id); } return; }
      if (pp && PPRO.indexOf(id) < 0) { return; }
      m.cat = groupOfSec(m.sec);
      (bySec[m.sec] = bySec[m.sec] || []).push(id);
    });
    SECTIONS.forEach(function (s) { (bySec[s[0]] || []).forEach(function (id) { ORDER_LIST.push(id); }); });
    // in Premiere Pro, only the groups that still have a tool
    if (pp) { for (var g = GROUPS.length - 1; g >= 0; g--) { if (!ORDER_LIST.some(function (id) { return META[id].cat === GROUPS[g]; })) { GROUPS.splice(g, 1); } } }
    return ORDER_LIST;
  }
  function sectionsOf(group) { return SECTIONS.filter(function (s) { return groupOfSec(s[0]) === group; }).map(function (s) { return s[0]; }); }

  // a control's panel meta: { ar, min, max ... }, or just its Arabic label, or [label, Arabic items];
  // slider ranges the host script gives (rg()) fill in what the panel leaves out
  function normMeta(m, c) {
    if (typeof m === 'string') { m = { ar: m }; }
    else if (Array.isArray(m)) { m = { ar: m[0], items: m[1] }; }
    else { m = m || {}; }
    var o = c[3];
    if (o && (c[1] === 'sl') && o.min !== undefined) {
      var r = {}, k;
      for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } }
      for (k in m) { if (m.hasOwnProperty(k)) { r[k] = m[k]; } }
      m = r;
    }
    return m;
  }
  // merged control list for a tool: host controls (+ UI meta) followed by panel-only extras
  function controlsOf(id) {
    var def = (window.SF_DEFS || {})[id] || { controls: [] };
    var meta = META[id] || { c: {} };
    var out = [];
    for (var i = 0; i < def.controls.length; i++) {
      var c = def.controls[i], m = normMeta(meta.c[c[0]], c);
      if (c[1] === 'ly' && !(c[3] && c[3].pick)) { continue; }
      if (ppro() && PP_HIDE[id] && PP_HIDE[id].indexOf(c[0]) >= 0) { continue; }
      var o = { id: c[0], type: c[1], en: c[2], ar: m.ar || c[2], def: c[4], host: true, m: m };
      if (c[1] === 'dd') {
        o.values = c[3].values;
        o.items = c[3].items.map(function (en, k) { return [c[3].values[k], en, (m.items && m.items[k]) || en]; });
        if (m.auto) { o.items.unshift(['auto', 'Auto (by language)', 'تلقائي (حسب اللغة)']); o.def = 'auto'; o.applyDefault = 'auto'; }
      }
      if (c[1] === 'pt') { o.def = m.def === undefined ? null : m.def; }
      out.push(o);
    }
    var extras = (meta.extras || []).slice();
    if (def.motion && !ppro()) { extras.push(MB, MB_AMOUNT); }
    extras.forEach(function (x) {
      out.push({ id: x.id, type: x.type, en: x.label[0], ar: x.label[1], def: x.def, host: false, extra: x, m: x,
        items: x.items, values: x.items ? x.items.map(function (it) { return it[0]; }) : null });
    });
    return out;
  }
  function defaults(id) {
    var o = {};
    controlsOf(id).forEach(function (c) { o[c.id] = (c.def && typeof c.def === 'object') ? c.def.slice() : c.def; });
    return o;
  }
  SF.tools = { meta: META, cats: GROUPS, sections: SECTIONS, secName: SEC_NAME, sectionsOf: sectionsOf, groupOfSec: groupOfSec, list: ORDER_LIST, add: add, finalize: finalize,
    controlsOf: controlsOf, defaults: defaults, ppro: PPRO, S: S, START: START, PLAYHEAD: PLAYHEAD, ORDER: ORDER, MODE_AR: MODE_AR, EASE_AR: EASE_AR, DIR4_AR: DIR4_AR, has: has };
})();
