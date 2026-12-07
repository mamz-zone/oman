/* SaaSFlow panel - Grids & layouts (2.0): Grid Builder with its focus camera and manual focus keys, manual keys
 * for the carousel, and the radial, scatter and deck layouts */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S, EASE_AR = TL.EASE_AR, START = TL.START, ORDER = TL.ORDER, PLAYHEAD = TL.PLAYHEAD;
  var has = TL.has;
  var notManual = function (p) { return p.motion && p.motion !== 'manual'; };
  var is3D = function (p) { return !!p.threeD; };
  var builds = function (p) { return p.build && p.build !== 'none'; };
  var AN = { group: 'anim' };
  function A(o, more) { var r = {}, k; for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } } for (k in more) { if (more.hasOwnProperty(k)) { r[k] = more[k]; } } return r; }
  function KEYS_C(unit) {
    return {
      op: { ar: 'الإجراء', ui: 'chips', items: ['انتقل إلى', 'التالي', 'السابق', 'امسح المفاتيح'] },
      cell: S(unit + ' (0 = الطبقة المحددة)', 0, 50, 1, '', { vis: function (p) { return !p.op || p.op === 'go'; },
        hint: ['0 = the cell of the selected layer (select a member, not the null). Or type a number.', '0 = خلية الطبقة المحددة (حدد إحدى الطبقات وليس الـ Null)، أو اكتب رقمًا.'] }),
      move: S('مدة الانتقال', 0, 5, 0.05, 's', { vis: function (p) { return p.op !== 'clear'; },
        hint: ['0 = one key at the playhead. Otherwise a key now and one at the end of the move.', '0 = مفتاح واحد عند المؤشر، وإلا مفتاح الآن ومفتاح عند نهاية الانتقال.'] }),
      hold: S('مدة التوقف بعده', 0, 10, 0.05, 's', { vis: function (p) { return p.op !== 'clear' && p.advance !== false; } }),
      ease: { ar: 'نوع الحركة', ui: 'chips', items: ['ناعم', 'قوي', 'خطي', 'ثبات ثم قفز'], vis: function (p) { return p.op !== 'clear'; } },
      advance: { ar: 'انقل مؤشر الوقت إلى نهاية التوقف', vis: function (p) { return p.op !== 'clear'; } }
    };
  }

  SF.tools.add({
    // ---------------------------------------------------------------- Grid Builder
    gridBuilder: {
      sec: 'grid.builder', need: 'two', preview: 'gridBuilder',
      icon: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6" opacity=".45"/>',
      name: ['Grid Builder', 'بناء الشبكة'],
      kw: ['grid builder cells rows columns wall gallery zoom focus camera fly through tiles bento layout keyframes manual', 'شبكة جريد خلايا صفوف أعمدة جدار معرض زوم تركيز كاميرا تنقل بلاطات بنتو تخطيط كي فريم يدوي'],
      desc: ['Lays the selected layers out in a grid and flies a virtual camera between its cells: keyframe the Focus Cell (Grid Focus Keys adds the keys for you) or let it step through on its own. Focus scale, dim and blur, 3D tilt, a curved wall, depth, and staggered builds in and out. Move, rotate or scale the controller null to move the whole grid.',
        'يرتّب الطبقات المحددة في شبكة ويحرّك كاميرا افتراضية بين خلاياها: اعمل كي فريم للخلية المركّز عليها (أداة مفاتيح الشبكة تضيفها لك) أو خلّها تتنقل تلقائيًا. تكبير الخلية المركّزة وتعتيم وتضبيب الباقي، وميل ثلاثي الأبعاد وجدار منحني وعمق، وظهور واختفاء متتابع. حرّك أو دوّر أو كبّر الـ Null لتحريك الشبكة كلها.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        columns: S('عدد الأعمدة', 1, 12, 1, ''),
        cellW: S('عرض الخلية', 0, 2000, 1, 'px', { hint: ['0 = measured from the largest layer.', '0 = يُقاس من أكبر طبقة.'] }),
        cellH: S('ارتفاع الخلية', 0, 2000, 1, 'px', { hint: ['0 = measured from the largest layer.', '0 = يُقاس من أكبر طبقة.'] }),
        gapX: S('المسافة الأفقية', 0, 400, 1, 'px'),
        gapY: S('المسافة العمودية', 0, 400, 1, 'px'),
        flow: { ar: 'ترتيب الخلايا', ui: 'chips', items: ['صفوف', 'صفوف من اليمين', 'أعمدة', 'متعرّج'] },
        brick: S('إزاحة الصفوف (طوب)', -100, 100, 1, '%'),
        fit: { ar: 'الحجم داخل الخلية', ui: 'chips', items: ['الحجم الأصلي', 'ملاءمة الخلية'] },
        cellScale: S('حجم العناصر', 10, 200, 1, '%'),
        fitFrame: { ar: 'ملاءمة الشبكة كاملة للإطار', hint: ['The whole grid fills 90% of the frame when Zoom is 0.', 'الشبكة كاملة تملأ 90% من الإطار عندما يكون التقريب 0.'] },
        motion: { ar: 'حركة الكاميرا', ui: 'chips', items: ['يدوي (كي فريم)', 'خطوة بخطوة', 'تكرار'], group: 'timing' },
        focus: S('الخلية المركّز عليها', 1, 50, 1, '', { group: 'timing',
          hint: ['Keyframe it in After Effects, or use Grid Focus Keys: the camera travels between the cells you key.', 'اعمل له كي فريم في أفتر إفكتس أو استخدم أداة مفاتيح الشبكة: الكاميرا تنتقل بين الخلايا اللي تحددها.'] }),
        zoom: S('التقريب على الخلية', 0, 100, 1, '%', { group: 'timing', hint: ['0 = the whole grid, 100 = the focus cell fills the frame.', '0 = الشبكة كاملة، 100 = الخلية المركّزة تملأ الإطار.'] }),
        travel: S('الابتعاد أثناء التنقل', 0, 100, 1, '%', { group: 'timing', vis: function (p) { return Number(p.zoom) > 0; } }),
        hold: S('مدة التوقف', 0, 5, 0.05, 's', { vis: notManual }),
        move: S('مدة الانتقال', 0.05, 3, 0.05, 's', { group: 'timing', vis: notManual }),
        easing: { ar: 'تسارع الانتقال', ui: 'chips', items: EASE_AR, group: 'timing', vis: notManual },
        focusScale: S('تكبير الخلية المركّزة', 50, 200, 1, '%', { group: 'look' }),
        dim: S('شفافية باقي الخلايا', 0, 100, 1, '%'),
        blur: S('ضبابية باقي الخلايا', 0, 40, 0.5, 'px'),
        threeD: { ar: 'ثلاثي الأبعاد (3D)', group: 'look', hint: ['Turns the members into 3D layers: tilt, curve and depth need it. Removing the grid turns them back.', 'يحوّل الطبقات إلى 3D: الميل والانحناء والعمق تحتاجه. إزالة الشبكة ترجعها كما كانت.'] },
        tiltX: S('الميل (X)', -60, 60, 1, '°', { group: 'look', vis: is3D }),
        tiltY: S('الدوران (Y)', -60, 60, 1, '°', { group: 'look', vis: is3D }),
        curve: S('انحناء الجدار', -180, 180, 1, '°', { group: 'look', vis: is3D, hint: ['Bends the rows around you like a video wall (minus: around a drum).', 'يثني الصفوف حولك مثل جدار شاشات (بالسالب: حول أسطوانة).'] }),
        depth: S('بروز الخلية المركّزة', 0, 800, 5, 'px', { group: 'look', vis: is3D }),
        build: A(AN, { ar: 'الظهور', ui: 'chips', items: ['بدون', 'تلاشي', 'تكبير', 'صعود', 'قلب', 'طيران'] }),
        buildOrder: A(AN, { ar: 'ترتيب الظهور', ui: 'chips', items: ['للأمام', 'للخلف', 'من المركز', 'قطري', 'عشوائي'], vis: builds }),
        stagger: A(AN, S('التتابع', 0, 0.5, 0.01, 's', { vis: builds })),
        buildDur: A(AN, S('مدة الظهور', 0.1, 2, 0.05, 's', { vis: builds })),
        buildDist: A(AN, S('مسافة الظهور', 0, 600, 5, 'px', { vis: function (p) { return has(p.build, ['rise', 'fly']); } })),
        buildEase: A(AN, { ar: 'تسارع الظهور', ui: 'chips', items: EASE_AR, vis: builds }),
        buildOut: A(AN, { ar: 'اختفاء متتابع في النهاية', vis: builds }),
        start: START
      },
      presets: [
        { n: ['Gallery wall', 'جدار معرض'], p: { columns: 3, zoom: 0, motion: 'manual', build: 'scale', buildOrder: 'center', focusScale: 100, dim: 100, blur: 0, threeD: false } },
        { n: ['Fly through', 'تنقّل بين الخلايا'], p: { motion: 'step', zoom: 85, travel: 45, hold: 1, move: 0.9, easing: 'inout', focusScale: 100, dim: 100, blur: 0 } },
        { n: ['Spotlight', 'تسليط الضوء'], p: { motion: 'step', zoom: 0, focusScale: 116, dim: 35, blur: 6, hold: 0.9, move: 0.5 } },
        { n: ['3D wall', 'جدار ثلاثي الأبعاد'], p: { threeD: true, curve: 70, tiltX: 10, depth: 160, motion: 'loop', zoom: 35, travel: 30, build: 'flip', buildOrder: 'diagonal' } },
        { n: ['Bento', 'بنتو'], p: { columns: 4, gapX: 24, gapY: 24, brick: 0, build: 'rise', buildOrder: 'diagonal', buildDist: 90, stagger: 0.05 } },
        { n: ['Brick wall', 'طوب'], p: { columns: 4, brick: 50, build: 'fade', buildOrder: 'random', stagger: 0.04 } }
      ]
    },
    gridKey: {
      sec: 'grid.builder', need: 'layers', preview: 'gridKey', action: true, runLabel: ['Add Keys', 'أضف المفاتيح'],
      icon: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6" opacity=".45"/><path d="M7 15l3 3-3 3-3-3z"/><path d="M17 15l3 3-3 3-3-3z" opacity=".45"/><path d="M10 18h4" opacity=".6"/>',
      name: ['Grid Focus Keys', 'مفاتيح الشبكة اليدوية'],
      kw: ['grid keyframes manual focus cell key camera go to next previous hold', 'مفاتيح كي فريم يدوي شبكة خلية تركيز كاميرا انتقل التالي السابق توقف'],
      desc: ['Manual keyframes for a Grid Builder: select a cell layer and press Add Keys, and the camera travels to it from the playhead over the move time; Next and Previous step one cell. The playhead moves on to the end of the hold, ready for the next key.',
        'مفاتيح يدوية لأداة بناء الشبكة: حدد طبقة خلية واضغط «أضف المفاتيح»، فتنتقل الكاميرا إليها من مؤشر الوقت خلال مدة الانتقال؛ و«التالي» و«السابق» تنتقل خلية واحدة. ويتقدم المؤشر لنهاية التوقف جاهزًا للمفتاح التالي.'],
      c: KEYS_C('رقم الخلية')
    },
    carouselKey: {
      sec: 'grid.carousel', need: 'layers', preview: 'carouselKey', action: true, runLabel: ['Add Keys', 'أضف المفاتيح'],
      icon: '<rect x="8" y="4" width="8" height="10" rx="1.6"/><rect x="2.5" y="6" width="4.5" height="6" rx="1.2" opacity=".45"/><rect x="17" y="6" width="4.5" height="6" rx="1.2" opacity=".45"/><path d="M8 19l2-2 2 2-2 2zM14 19l2-2 2 2-2 2z"/>',
      name: ['Carousel Keys', 'مفاتيح الكاروسيل اليدوية'],
      kw: ['carousel keyframes manual active item key slide go to next previous hold', 'مفاتيح كي فريم يدوي كاروسيل بطاقة نشطة انتقل التالي السابق توقف سلايدر'],
      desc: ['Manual keyframes for a Carousel: select a card and press Add Keys, and it turns to the front from the playhead over the move time; Next and Previous turn one card. The carousel switches to Static so your keys drive it.',
        'مفاتيح يدوية للكاروسيل: حدد بطاقة واضغط «أضف المفاتيح»، فتدور إلى الواجهة من مؤشر الوقت خلال مدة الانتقال؛ و«التالي» و«السابق» تدور بطاقة واحدة. ويتحول الكاروسيل إلى «ثابت» لتتحكم به مفاتيحك.'],
      c: KEYS_C('رقم البطاقة')
    },

    // ---------------------------------------------------------------- layouts
    radialLayout: {
      sec: 'grid.layouts', need: 'two', preview: 'radialLayout',
      icon: '<circle cx="12" cy="12" r="7.5" stroke-dasharray="2 2.4" opacity=".55"/><circle cx="12" cy="4.5" r="2"/><circle cx="18.5" cy="15.8" r="2"/><circle cx="5.5" cy="15.8" r="2"/>',
      name: ['Radial Layout', 'توزيع دائري'],
      kw: ['radial circle arc spiral sunflower ring around orbit arrange layout spin', 'دائري دائرة قوس حلزون عباد الشمس حلقة حول مدار ترتيب توزيع دوران'],
      desc: ['Arranges the selected layers on a circle, an arc, a spiral or a sunflower around the controller null; turn or spin it, tilt it in perspective, expand it from the center and reveal the items one by one.',
        'يوزّع الطبقات المحددة على دائرة أو قوس أو حلزون أو نمط عباد الشمس حول الـ Null؛ دوّرها أو اجعلها تلف باستمرار، أمِلها بمنظور، وافتحها من المركز وأظهر العناصر واحدًا تلو الآخر.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        shape: { ar: 'الشكل', ui: 'chips', items: ['دائرة', 'قوس', 'حلزون', 'عباد الشمس'] },
        radius: S('نصف القطر', 0, 1500, 1, 'px', { vis: function (p) { return p.shape !== 'sunflower'; } }),
        arc: S('زاوية القوس / الحلزون', 10, 1080, 1, '°', { vis: function (p) { return has(p.shape, ['arc', 'spiral']); } }),
        startAngle: S('زاوية البداية', -180, 180, 1, '°'),
        growth: S('نمو الحلزون', 0, 300, 1, 'px', { vis: function (p) { return p.shape === 'spiral'; } }),
        spacing: S('التباعد', 10, 300, 1, 'px', { vis: function (p) { return p.shape === 'sunflower'; } }),
        reverse: 'عكس اتجاه الدوران',
        align: { ar: 'اتجاه العناصر', ui: 'chips', items: ['قائمة', 'للخارج', 'للداخل'] },
        turn: S('تدوير', -360, 360, 1, '°', { group: 'anim', hint: ['Keyframe it to turn the ring by hand.', 'اعمل له كي فريم لتدوير الحلقة يدويًا.'] }),
        spin: S('سرعة الدوران', -180, 180, 1, '°/s', { group: 'anim' }),
        tilt: S('الميل', -80, 80, 1, '°', { group: 'look' }),
        depthScale: S('تصغير البعيد', 0, 100, 1, '%', { group: 'look' }),
        expand: S('الانفتاح', 0, 150, 1, '%', { group: 'anim' }),
        reveal: S('الإظهار', 0, 100, 1, '%', { group: 'anim' }),
        build: { ar: 'الظهور', ui: 'chips', items: ['بدون', 'انفجار للخارج', 'واحدًا تلو الآخر'], group: 'anim' },
        buildDur: S('مدة الظهور', 0.1, 3, 0.05, 's', { group: 'anim', vis: function (p) { return p.build !== 'none'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'anim', vis: function (p) { return p.build !== 'none'; } },
        start: START
      },
      presets: [
        { n: ['Ring', 'حلقة'], p: { shape: 'circle', radius: 340, align: 'upright', build: 'burst', spin: 0, tilt: 0 } },
        { n: ['Orbit', 'مدار'], p: { shape: 'circle', radius: 420, tilt: 62, depthScale: 45, spin: 30, build: 'burst' } },
        { n: ['Fan arc', 'قوس'], p: { shape: 'arc', arc: 140, startAngle: -90, radius: 520, align: 'out', build: 'reveal' } },
        { n: ['Spiral', 'حلزون'], p: { shape: 'spiral', arc: 540, radius: 80, growth: 46, build: 'reveal', align: 'out' } },
        { n: ['Sunflower', 'عباد الشمس'], p: { shape: 'sunflower', spacing: 90, build: 'reveal', spin: 8 } }
      ]
    },
    scatterLayout: {
      sec: 'grid.layouts', need: 'two', preview: 'scatterLayout',
      icon: '<rect x="3" y="4" width="6" height="4.5" rx="1" transform="rotate(-14 6 6)"/><rect x="14" y="3.5" width="6" height="4.5" rx="1" transform="rotate(18 17 6)"/><rect x="9" y="14" width="6" height="4.5" rx="1" transform="rotate(-6 12 16)"/><path d="M7.5 11l2.5 1.5M16.5 10.5l-2 2" opacity=".55"/>',
      name: ['Scatter & Assemble', 'تبعثر وتجميع'],
      kw: ['scatter assemble disperse explode gather random throw pieces build', 'تبعثر تجميع تفرق انفجار لم عشوائي قطع بناء'],
      desc: ['Throws the selected layers around an area with random position, depth, rotation, scale, opacity and blur, then gathers them back into place (or the other way round), with a stagger and an optional drift while they are out.',
        'يبعثر الطبقات المحددة في مساحة بموضع وعمق ودوران وحجم وشفافية وضبابية عشوائية، ثم يجمعها في أماكنها (أو العكس)، بتتابع وطفو اختياري أثناء تبعثرها.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        motion: { ar: 'الحركة', ui: 'chips', items: ['يدوي', 'تجميع', 'تبعثر'] },
        amount: S('مقدار التبعثر', 0, 100, 1, '%', { vis: function (p) { return p.motion === 'manual'; }, hint: ['Keyframe it to animate by hand: 100 = scattered, 0 = in place.', 'اعمل له كي فريم للتحريك يدويًا: 100 = متبعثر، 0 = في مكانه.'] }),
        width: S('عرض المساحة', 0, 4000, 10, 'px'),
        height: S('ارتفاع المساحة', 0, 4000, 10, 'px'),
        depth: S('عمق المساحة (3D)', 0, 4000, 10, 'px'),
        rotate: S('الدوران العشوائي', 0, 360, 1, '°', { group: 'look' }),
        scaleRange: S('تفاوت الحجم', 0, 100, 1, '%', { group: 'look' }),
        fade: S('الشفافية وهي متبعثرة', 0, 100, 1, '%', { group: 'look' }),
        blur: S('الضبابية وهي متبعثرة', 0, 40, 0.5, 'px', { group: 'look' }),
        drift: S('الطفو', 0, 200, 1, 'px', { group: 'look' }),
        seed: S('البذرة العشوائية', 1, 999, 1, ''),
        duration: S('المدة', 0.1, 4, 0.05, 's', { vis: function (p) { return p.motion !== 'manual'; } }),
        stagger: S('التتابع', 0, 0.5, 0.01, 's', { vis: function (p) { return p.motion !== 'manual'; } }),
        order: { ar: 'ترتيب الحركة', ui: 'chips', items: ['للأمام', 'للخلف', 'عشوائي'], group: 'timing', vis: function (p) { return p.motion !== 'manual'; } },
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing', vis: function (p) { return p.motion !== 'manual'; } },
        start: START
      },
      presets: [
        { n: ['Assemble', 'تجميع'], p: { motion: 'assemble', rotate: 90, scaleRange: 40, fade: 0, blur: 8, easing: 'expo' } },
        { n: ['Explode out', 'انفجار'], p: { motion: 'disperse', width: 2600, height: 1600, rotate: 180, fade: 0, blur: 14, easing: 'expo', stagger: 0.02 } },
        { n: ['Floating', 'طفو'], p: { motion: 'manual', amount: 35, drift: 40, rotate: 20, scaleRange: 10, fade: 100, blur: 0 } },
        { n: ['Deep 3D', 'عمق 3D'], p: { motion: 'assemble', depth: 2400, rotate: 120, blur: 6, easing: 'inout', duration: 1.6 } }
      ]
    },
    deckLayout: {
      sec: 'grid.layouts', need: 'two', preview: 'deckLayout',
      icon: '<rect x="8" y="5" width="8" height="12" rx="1.5" transform="rotate(-16 12 17)" opacity=".5"/><rect x="8" y="5" width="8" height="12" rx="1.5" transform="rotate(16 12 17)" opacity=".5"/><rect x="8" y="5" width="8" height="12" rx="1.5"/>',
      name: ['Deck & Fan', 'رزمة ومروحة'],
      kw: ['deck fan cards hand cascade pile row spread stack lift pick', 'رزمة مروحة بطاقات ورق لعب شلال كومة صف فرد تكديس رفع اختيار'],
      desc: ['Takes the selected cards from one neat stack into a fan, a cascade, a messy pile or a row, and back; lift any card out of the deck. Keyframe Spread and Lift Card for your own timing.',
        'يحوّل البطاقات المحددة من رزمة مرتبة إلى مروحة أو شلال أو كومة عشوائية أو صف، والعكس؛ وارفع أي بطاقة من الرزمة. اعمل كي فريم للانتشار ولرفع البطاقة بتوقيتك.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        style: { ar: 'الشكل', ui: 'chips', items: ['مروحة', 'شلال', 'كومة', 'صف'] },
        motion: { ar: 'الحركة', ui: 'chips', items: ['يدوي', 'انتشار', 'تجميع'] },
        spread: S('الانتشار', 0, 100, 1, '%', { vis: function (p) { return p.motion === 'manual'; } }),
        angle: S('زاوية المروحة', 0, 40, 0.5, '°', { vis: function (p) { return p.style === 'fan'; } }),
        radius: S('بُعد المحور', 100, 3000, 10, 'px', { vis: function (p) { return p.style === 'fan'; } }),
        offsetX: S('الإزاحة الأفقية', -300, 300, 1, 'px', { vis: function (p) { return has(p.style, ['cascade', 'pile']); } }),
        offsetY: S('الإزاحة العمودية', -300, 300, 1, 'px', { vis: function (p) { return has(p.style, ['cascade', 'pile']); } }),
        spacing: S('التباعد', 0, 1500, 5, 'px', { vis: function (p) { return p.style === 'row'; } }),
        messy: S('العشوائية', 0, 30, 0.5, '°'),
        seed: S('البذرة العشوائية', 1, 999, 1, ''),
        depthStep: S('العمق بين البطاقات (3D)', 0, 100, 1, 'px', { group: 'look' }),
        lift: S('رفع البطاقة رقم', 0, 30, 1, '', { group: 'anim', hint: ['0 = none. Keyframe it to pick cards one after another.', '0 = بدون. اعمل له كي فريم لاختيار البطاقات واحدة بعد الأخرى.'] }),
        liftAmount: S('مقدار الرفع', 0, 400, 1, 'px', { group: 'anim', vis: function (p) { return Number(p.lift) > 0; } }),
        duration: S('المدة', 0.1, 3, 0.05, 's', { vis: function (p) { return p.motion !== 'manual'; } }),
        stagger: S('التتابع', 0, 0.5, 0.01, 's', { vis: function (p) { return p.motion !== 'manual'; } }),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing', vis: function (p) { return p.motion !== 'manual'; } },
        start: START
      },
      presets: [
        { n: ['Hand of cards', 'ورق في اليد'], p: { style: 'fan', angle: 11, radius: 900, messy: 2, motion: 'out', easing: 'back' } },
        { n: ['Cascade', 'شلال'], p: { style: 'cascade', offsetX: 70, offsetY: 46, messy: 0, motion: 'out', easing: 'expo' } },
        { n: ['Messy pile', 'كومة'], p: { style: 'pile', offsetX: 120, offsetY: 80, messy: 18, motion: 'out', easing: 'back' } },
        { n: ['Line up', 'صف'], p: { style: 'row', messy: 0, motion: 'out', easing: 'inout', stagger: 0.08 } }
      ]
    }
  });
})();
