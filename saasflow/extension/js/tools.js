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
      cat: 'text', need: 'text', preview: 'text',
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
      cat: 'text', need: 'text', preview: 'text',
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
      cat: 'text', need: 'text', preview: 'text',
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
      cat: 'text', need: 'textOrNone', preview: 'counter',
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
      cat: 'animate', need: 'layers', preview: 'ui',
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
      cat: 'animate', need: 'layers', preview: 'ui',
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
      cat: 'animate', need: 'two', preview: 'ui',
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
      cat: 'animate', need: 'layers', preview: 'ui',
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
      cat: 'animate', need: 'layers', preview: 'ui',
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
      cat: 'animate', need: 'layers', preview: 'ui',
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
    // ---------------------------------------------------------------- TRANSITIONS
    wipeReveal: {
      cat: 'transitions', need: 'layers', preview: 'reveal',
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
      cat: 'transitions', need: 'layers', preview: 'text',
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
      cat: 'transitions', need: 'layers', preview: 'reveal',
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
    // ---------------------------------------------------------------- INTERACTION
    cursor: {
      cat: 'interaction', need: 'layers', preview: 'ui',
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
      cat: 'interaction', need: 'layers', preview: 'ui', pointer: true,
      name: ['Hover', 'التمرير'],
      kw: ['hover proximity magnetic scale tilt mouse over', 'تمرير اقتراب مغناطيسي تكبير ميل'],
      desc: ['Layers grow, tilt or move when the cursor gets close.', 'تكبر الطبقات أو تميل أو تتحرك عند اقتراب المؤشر.'],
      c: {
        mode: { ar: 'التحكم', items: ['المؤشر', 'يدوي'] },
        animScale: { ar: 'تحريك الحجم' },
        animRotation: { ar: 'تحريك الدوران' },
        animPosition: { ar: 'تحريك الموضع' },
        move: { ar: 'اتجاه الحركة', items: ['نحو المؤشر', 'بعيدًا عنه', 'للأعلى'], vis: function (p) { return !!p.animPosition; } },
        radius: S('نصف قطر التأثير', 10, 1000, 5, 'px'),
        scale: S('التكبير', 0, 100, 1, '%', { vis: function (p) { return !!p.animScale; } }),
        angle: S('زاوية الميل', -45, 45, 0.5, '°', { vis: function (p) { return !!p.animRotation; } }),
        distance: S('المسافة', 0, 200, 1, 'px', { vis: function (p) { return !!p.animPosition; } }),
        smooth: S('النعومة', 0, 1, 0.01, 's'),
        amount: S('المقدار', 0, 100, 1, '%', { vis: function (p) { return p.mode === 'manual'; } })
      }
    },
    smartZoom: {
      cat: 'interaction', need: 'layers', preview: 'ui',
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
      cat: 'interaction', need: 'layers', preview: 'ui',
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
      cat: 'appearance', need: 'layers', preview: 'ui',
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
      cat: 'appearance', need: 'layers', preview: 'ui',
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
      cat: 'appearance', need: 'layers', preview: 'ui',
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
      cat: 'utilities', need: 'keys', preview: 'ease', action: 'ease',
      name: ['Smart Ease', 'التنعيم الذكي'],
      kw: ['ease easing curve bezier speed graph velocity keyframes', 'تنعيم منحنى سرعة بيزيه مفاتيح'],
      desc: ['Shape the speed of selected keyframes with a bezier curve.', 'تحكّم بسرعة المفاتيح المحددة بمنحنى بيزيه.'],
      c: {}
    },
    loop: {
      cat: 'utilities', need: 'keys', preview: 'loop',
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
      cat: 'utilities', need: 'layers', preview: 'anchor', action: 'anchor',
      name: ['Anchor Point', 'نقطة الارتكاز'],
      kw: ['anchor point pivot center origin', 'نقطة ارتكاز محور مركز أصل'],
      desc: ['Move the anchor point without moving the layer.', 'انقل نقطة الارتكاز دون أن تتحرك الطبقة.'],
      c: {}
    }
  };

  var CATS = ['text', 'animate', 'transitions', 'interaction', 'appearance', 'utilities'];
  var ORDER_LIST = ['textAnim', 'typing', 'exploder', 'counter', 'uiSequence', 'bounce', 'carousel', 'autoInOut', 'float', 'shake',
    'wipeReveal', 'gradientReveal', 'pixelWipe', 'cursor', 'hover', 'smartZoom', 'spotlight', 'glass', 'gradient', 'shadow', 'smartEase', 'loop', 'anchor'];

  // merged control list for a tool: host controls (+ UI meta) followed by panel-only extras
  function controlsOf(id) {
    var def = (window.SF_DEFS || {})[id] || { controls: [] };
    var meta = META[id] || { c: {} };
    var out = [];
    for (var i = 0; i < def.controls.length; i++) {
      var c = def.controls[i], m = meta.c[c[0]] || {};
      if (c[1] === 'ly') { continue; }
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
    if (def.motion) { extras.push(MB, MB_AMOUNT); }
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
  SF.tools = { meta: META, cats: CATS, list: ORDER_LIST, controlsOf: controlsOf, defaults: defaults };
})();
