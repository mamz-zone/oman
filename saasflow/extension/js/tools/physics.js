/* SaaSFlow panel - Physics (Gravity, Orbit, Wind, Magnet), light transitions (Light Leak, Flash, Blur Dissolve)
 * and 3D transitions (Flip 3D, Cube Turn, Page Curl) */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S, EASE_AR = TL.EASE_AR, MODE_AR = TL.MODE_AR, START = TL.START, PLAYHEAD = TL.PLAYHEAD, ORDER = TL.ORDER;
  var has = TL.has;
  var T = { group: 'timing' }, LK = { group: 'look' }, AN = { group: 'anim' };
  function A(o, more) { var r = {}, k; for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } } for (k in more) { if (more.hasOwnProperty(k)) { r[k] = more[k]; } } return r; }
  var TRANS_T = {
    mode: { ar: 'الوضع', items: MODE_AR, group: 'timing' },
    duration: S('المدة', 0.05, 5, 0.05, 's', T),
    easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' },
    start: START
  };

  SF.tools.add({
    // ---------------------------------------------------------------- physics
    gravity: {
      sec: 'anim.physics', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="6.5" r="3"/><path d="M4 20h16"/><path d="M12 11v4.5M9.8 13.6L12 15.8l2.2-2.2" opacity=".6"/>',
      name: ['Gravity', 'الجاذبية'],
      kw: ['gravity drop fall bounce ball physics toss throw land impact squash floor', 'جاذبية سقوط ارتداد كرة فيزياء رمي هبوط ارتطام انضغاط أرض'],
      desc: ['Real ballistics: the layer drops onto its own spot and bounces, losing speed on every hit, or is tossed in from the side spinning, or hops and falls out of frame. It squashes on the floor at each impact.',
        'فيزياء حقيقية: الطبقة تسقط على مكانها وترتد وتفقد سرعتها مع كل ارتطام، أو تُرمى من الجانب وهي تدور، أو تقفز ثم تسقط خارج الكادر. وتنضغط على الأرض عند كل ارتطام.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'الحركة', ui: 'chips', items: ['سقوط', 'رمي', 'سقوط للخارج'] },
        height: S('الارتفاع', 0, 2000, 1, 'px', { hint: ['Fall Away: how high it hops before falling.', 'في السقوط للخارج: ارتفاع القفزة قبل السقوط.'] }),
        gravity: S('قوة الجاذبية', 200, 12000, 10, 'px/s²'),
        bounce: S('الارتداد', 0, 95, 1, '%', { vis: function (p) { return p.mode !== 'fall'; } }),
        side: { ar: 'الرمي من', ui: 'chips', items: ['اليسار', 'اليمين'], vis: function (p) { return has(p.mode, ['toss', 'fall']); } },
        distance: S('مسافة الرمي', 0, 2000, 1, 'px', { vis: function (p) { return has(p.mode, ['toss', 'fall']); },
          hint: ['Fall Away: sideways drift per second.', 'في السقوط للخارج: الانجراف الجانبي في الثانية.'] }),
        spin: S('الدوران', -1080, 1080, 1, '°', AN),
        squash: S('الانضغاط عند الارتطام', 0, 80, 1, '%', LK),
        start: START
      },
      presets: [
        { n: ['Ball drop', 'سقوط كرة'], p: { mode: 'drop', height: 700, gravity: 4000, bounce: 55, squash: 22, spin: 0 } },
        { n: ['Heavy thud', 'ارتطام ثقيل'], p: { mode: 'drop', height: 600, gravity: 9000, bounce: 12, squash: 30, spin: 0 } },
        { n: ['Toss in', 'رمي للداخل'], p: { mode: 'toss', height: 500, distance: 700, spin: 360, bounce: 40 } },
        { n: ['Fall off', 'سقوط للخارج'], p: { mode: 'fall', height: 300, distance: 80, spin: 120 } },
        { n: ['Feather', 'ريشة'], p: { mode: 'drop', height: 400, gravity: 900, bounce: 20, squash: 0 } }
      ]
    },
    orbit: {
      sec: 'anim.physics', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="2.6"/><ellipse cx="12" cy="12" rx="9" ry="4.2" opacity=".55"/><circle cx="20" cy="10.8" r="1.6" fill="currentColor" stroke="none"/>',
      name: ['Orbit', 'المدار'],
      kw: ['orbit circle around revolve planet satellite figure eight loop path tilt', 'مدار دوران حول كوكب قمر صناعي رقم ثمانية مسار ميل'],
      desc: ['The layer circles round its own spot, or traces a figure eight, with the orbit tilted in depth. Several layers spread evenly round the path like satellites.',
        'الطبقة تدور حول مكانها أو ترسم رقم 8، مع إمالة المدار في العمق. وعند اختيار عدة طبقات تتوزع بالتساوي على المدار مثل الأقمار.'],
      extras: [PLAYHEAD],
      c: {
        path: { ar: 'المسار', ui: 'chips', items: ['دائرة', 'رقم 8'] },
        radius: S('نصف القطر', 0, 1500, 1, 'px'),
        period: S('مدة الدورة', 0.2, 20, 0.05, 's'),
        reverse: 'عكس عقارب الساعة',
        phase: S('زاوية البداية', -360, 360, 1, '°'),
        spread: { ar: 'توزيع الطبقات حول المدار', hint: ['With several layers selected, each starts a step further round.', 'عند تحديد عدة طبقات، تبدأ كل طبقة بعد التي قبلها على المدار.'] },
        tilt: S('ميل المدار', -85, 85, 1, '°', A(LK, { hint: ['3D layers move in real depth; 2D layers shrink at the back.', 'طبقات 3D تتحرك في عمق حقيقي، و2D تصغر عندما تكون في الخلف.'] })),
        depthScale: S('تصغير البعيد', 0, 100, 1, '%', A(LK, { vis: function (p) { return Number(p.tilt) !== 0; } })),
        align: { ar: 'اتجاه الطبقة', ui: 'chips', items: ['قائمة', 'تتبع المسار'], group: 'look' },
        rampIn: S('مدة الانطلاق', 0, 3, 0.05, 's', T),
        start: START
      },
      presets: [
        { n: ['Planet', 'كوكب'], p: { path: 'circle', radius: 260, period: 5, tilt: 65, depthScale: 40, align: 'upright' } },
        { n: ['Gentle circle', 'دائرة هادئة'], p: { path: 'circle', radius: 24, period: 3, tilt: 0, rampIn: 0.4 } },
        { n: ['Figure eight', 'رقم 8'], p: { path: 'eight', radius: 140, period: 4, tilt: 0 } },
        { n: ['Satellites', 'أقمار'], p: { path: 'circle', radius: 220, period: 6, tilt: 70, spread: true, align: 'follow', depthScale: 35 } }
      ]
    },
    wind: {
      sec: 'anim.physics', need: 'layers', preview: 'ui',
      icon: '<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3" opacity=".7"/><path d="M3 19h6" opacity=".45"/>',
      name: ['Wind', 'الريح'],
      kw: ['wind gust breeze storm sway flutter flag plant sign blow lean', 'ريح رياح هبة نسيم عاصفة تمايل رفرفة علم نبات لافتة ميلان'],
      desc: ['Gusts of wind bend the layer round an edge: a steady lean, a slow sway and a fast flutter, with natural random gusts. Plants bend from the bottom, signs hang from the top, flags flap from the side.',
        'هبّات ريح تُميل الطبقة حول أحد أطرافها: ميلان ثابت وتمايل بطيء ورفرفة سريعة، مع هبّات عشوائية طبيعية. النباتات تميل من الأسفل، واللافتات تتدلى من الأعلى، والأعلام ترفرف من الجانب.'],
      extras: [PLAYHEAD],
      c: {
        strength: S('قوة الريح', 0, 45, 0.5, '°'),
        gust: S('الهبّات', 0, 100, 1, '%'),
        speed: S('سرعة الهبّات', 0.05, 4, 0.05, ''),
        flutter: S('الرفرفة', 0, 200, 1, '%'),
        from: { ar: 'الريح من', ui: 'chips', items: ['اليسار', 'اليمين'] },
        pivot: { ar: 'نقطة التثبيت', ui: 'chips', items: ['الأسفل', 'الأعلى', 'اليسار', 'اليمين'] },
        drift: S('الانجراف', 0, 300, 1, 'px', AN),
        seed: S('البذرة العشوائية', 0, 100, 1, '', AN),
        rampIn: S('مدة البداية', 0, 5, 0.05, 's', T),
        start: START
      },
      presets: [
        { n: ['Breeze', 'نسيم'], p: { strength: 6, gust: 40, speed: 0.8, flutter: 20, pivot: 'bottom' } },
        { n: ['Storm', 'عاصفة'], p: { strength: 22, gust: 90, speed: 2.2, flutter: 80, drift: 20, pivot: 'bottom' } },
        { n: ['Hanging sign', 'لافتة معلقة'], p: { strength: 12, gust: 60, speed: 1, flutter: 15, pivot: 'top' } },
        { n: ['Flag', 'علم'], p: { strength: 8, gust: 50, speed: 1.6, flutter: 120, pivot: 'left' } }
      ]
    },
    magnet: {
      sec: 'anim.physics', need: 'two', preview: 'magnet',
      icon: '<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 4h3v8a3 3 0 0 0 6 0V4h3" opacity=".55"/><path d="M6 7h3M15 7h3" opacity=".8"/>',
      name: ['Magnet', 'المغناطيس'],
      kw: ['magnet repel attract field force push pull swirl cursor grid icons react physics', 'مغناطيس تنافر تجاذب مجال قوة دفع سحب دوامة مؤشر شبكة أيقونات تفاعل فيزياء'],
      desc: ['A magnet null pushes, pulls or swirls the selected layers as it passes: nearby layers move away, grow, tilt or fade, then settle back. Move or keyframe the null, parent it to a cursor, or let it sweep, orbit or trace an eight.',
        'Null مغناطيسي يدفع الطبقات المحددة أو يسحبها أو يدوّرها عند مروره: الطبقات القريبة تبتعد وتكبر وتميل أو تتلاشى ثم ترجع لمكانها. حرّك الـ Null أو اعمل له كي فريم أو اربطه بمؤشر، أو اتركه يمسح أو يدور أو يرسم رقم 8.'],
      extras: [PLAYHEAD],
      c: {
        mode: { ar: 'النوع', ui: 'chips', items: ['تنافر', 'تجاذب', 'دوامة'] },
        strength: S('القوة', -600, 600, 1, 'px'),
        radius: S('نطاق التأثير', 20, 1500, 1, 'px'),
        scale: S('تكبير القريب', -100, 150, 1, '%', LK),
        tilt: S('الميلان', -60, 60, 1, '°', LK),
        fade: S('تلاشي القريب', 0, 100, 1, '%', LK),
        lag: S('التأخير', 0, 1, 0.01, 's', AN),
        path: { ar: 'مسار المغناطيس', ui: 'chips', items: ['ثابت', 'مسح', 'مدار', 'رقم 8'], group: 'anim',
          hint: ['Static: drag or keyframe the "SaaSFlow Magnet" null yourself.', 'ثابت: حرّك الـ Null المسمى "SaaSFlow Magnet" أو اعمل له كي فريم بنفسك.'] },
        pathSize: S('حجم المسار', 0, 1500, 1, 'px', A(AN, { vis: function (p) { return p.path !== 'static'; } })),
        pathDur: S('مدة المسار', 0.2, 20, 0.05, 's', A(AN, { vis: function (p) { return p.path !== 'static'; } })),
        start: START
      },
      presets: [
        { n: ['Cursor repel', 'تنافر مع المؤشر'], p: { mode: 'repel', path: 'static', strength: 120, radius: 300, scale: 10, tilt: 8 } },
        { n: ['Sweep', 'مسح'], p: { mode: 'repel', path: 'sweep', strength: 160, radius: 380, pathSize: 600, pathDur: 3 } },
        { n: ['Black hole', 'ثقب أسود'], p: { mode: 'attract', path: 'orbit', strength: 300, radius: 600, scale: -30, fade: 40 } },
        { n: ['Whirlpool', 'دوامة'], p: { mode: 'swirl', path: 'orbit', strength: 140, radius: 500, tilt: 20 } }
      ]
    },

    // ---------------------------------------------------------------- light transitions
    lightLeak: {
      sec: 'trans.light', need: 'none', preview: 'lightLeak',
      icon: '<circle cx="8" cy="10" r="5" opacity=".55"/><circle cx="15" cy="13" r="6"/><path d="M3 20l18-16" opacity=".3"/>',
      name: ['Light Leak', 'تسرّب الضوء'],
      kw: ['light leak film burn flare warm glow transition overlay add sweep', 'تسرب ضوء حرق فيلم توهج دافئ انتقال طبقة مسح'],
      desc: ['Soft blobs of warm (or cool) light sweep over the frame from the playhead and fade: a film-burn transition on its own added light layer, with an optional flash at its peak.',
        'بقع ضوء دافئة (أو باردة) ناعمة تمر على الكادر من مؤشر الوقت ثم تتلاشى: انتقال حرق فيلم على طبقة ضوء خاصة به، مع وميض اختياري عند الذروة.'],
      c: {
        palette: { ar: 'الألوان', ui: 'chips', items: ['دافئ', 'غروب', 'بارد', 'بنفسجي', 'مخصص'] },
        colorA: { ar: 'اللون الأول', vis: function (p) { return p.palette === 'custom'; } },
        colorB: { ar: 'اللون الثاني', vis: function (p) { return p.palette === 'custom'; } },
        motion: { ar: 'الحركة', ui: 'chips', items: ['مسح لليمين', 'مسح لليسار', 'انفجار', 'انجراف'], group: 'anim' },
        intensity: S('الشدة', 0, 100, 1, '%'),
        size: S('الحجم', 10, 200, 1, '%'),
        flash: S('وميض الذروة', 0, 100, 1, '%', LK),
        duration: S('المدة', 0.1, 6, 0.05, 's', T)
      },
      presets: [
        { n: ['Film burn', 'حرق فيلم'], p: { palette: 'sunset', motion: 'ltr', intensity: 100, size: 80, flash: 40, duration: 1.4 } },
        { n: ['Soft warm', 'دافئ ناعم'], p: { palette: 'warm', motion: 'drift', intensity: 60, size: 100, flash: 0, duration: 2 } },
        { n: ['Cool sweep', 'مسح بارد'], p: { palette: 'cool', motion: 'rtl', intensity: 80, size: 70, flash: 15 } },
        { n: ['Brand burst', 'انفجار بنفسجي'], p: { palette: 'purple', motion: 'burst', intensity: 90, size: 90, flash: 30, duration: 1 } }
      ]
    },
    flashTrans: {
      sec: 'trans.light', need: 'none', preview: 'flashTrans',
      icon: '<path d="M13 2L5 13.5h6L10 22l8-11.5h-6z"/>',
      name: ['Flash Transition', 'انتقال الفلاش'],
      kw: ['flash transition white dip to black color exposure burn strobe cut', 'فلاش انتقال أبيض تلاشي أسود لون تعريض حرق ومضات قطع'],
      desc: ['A flash over the cut from the playhead: a camera-style white flash, a dip to any colour, an exposure burn with bloom, or strobes. Put the playhead just before your cut.',
        'فلاش فوق القطع من مؤشر الوقت: فلاش أبيض مثل الكاميرا، أو تلاشي إلى أي لون، أو حرق إضاءة مع توهج، أو ومضات متتالية. ضع المؤشر قبل القطع بقليل.'],
      c: {
        style: { ar: 'النوع', ui: 'chips', items: ['فلاش أبيض', 'تلاشي للون', 'حرق الإضاءة', 'ومضات'] },
        color: { ar: 'اللون', vis: function (p) { return p.style !== 'burn'; } },
        intensity: S('الشدة', 0, 100, 1, '%'),
        peak: S('وقت الذروة', 5, 95, 1, '%', T),
        strobes: S('عدد الومضات', 1, 12, 1, '', { vis: function (p) { return p.style === 'strobe'; } }),
        bloom: S('التوهج', 0, 100, 1, '%', LK),
        duration: S('المدة', 0.1, 3, 0.05, 's', T)
      },
      presets: [
        { n: ['Camera flash', 'فلاش كاميرا'], p: { style: 'flash', color: '#ffffff', duration: 0.5, peak: 20, bloom: 50 } },
        { n: ['Dip to black', 'تلاشي للأسود'], p: { style: 'dip', color: '#000000', duration: 1, peak: 50, bloom: 0 } },
        { n: ['Exposure burn', 'حرق الإضاءة'], p: { style: 'burn', duration: 0.8, peak: 40, bloom: 80 } },
        { n: ['Strobe', 'ومضات'], p: { style: 'strobe', color: '#ffffff', strobes: 4, duration: 0.8 } }
      ]
    },
    blurDissolve: {
      sec: 'trans.light', need: 'layers', preview: 'text',
      icon: '<rect x="4" y="6" width="16" height="12" rx="2.5" opacity=".35"/><rect x="7" y="9" width="10" height="6" rx="1.5"/><path d="M2 12h1.5M20.5 12H22" opacity=".5"/>',
      name: ['Blur Dissolve', 'ذوبان بالبلور'],
      kw: ['blur dissolve transition dreamy soft zoom directional spin glow fade in out', 'بلور ذوبان انتقال حالم ناعم زووم اتجاهي لف توهج ظهور اختفاء'],
      desc: ['The layer melts in or out through a soft, directional, zoom or spin blur, with a glow, a gentle scale and a fade.',
        'الطبقة تظهر أو تختفي بالذوبان عبر بلور ناعم أو اتجاهي أو زووم أو لف، مع توهج وتغيير بسيط في الحجم وتلاشي.'],
      extras: [PLAYHEAD],
      c: A({
        type: { ar: 'نوع البلور', ui: 'chips', items: ['ناعم', 'اتجاهي', 'زووم', 'لف'] },
        amount: S('قوة البلور', 0, 200, 0.5, 'px'),
        angle: S('الزاوية', -180, 180, 1, '°', { vis: function (p) { return p.type === 'dir'; } }),
        scale: S('الحجم عند البداية', 50, 200, 1, '%'),
        glow: S('التوهج', 0, 200, 1, '%', LK),
        fade: { ar: 'تلاشي الشفافية', group: 'look' }
      }, TRANS_T),
      presets: [
        { n: ['Dreamy', 'حالم'], p: { type: 'soft', amount: 60, glow: 90, scale: 104, easing: 'smooth' } },
        { n: ['Whoosh', 'اندفاع'], p: { type: 'dir', amount: 120, angle: 0, scale: 100, glow: 20, easing: 'expo' } },
        { n: ['Zoom punch', 'زووم قوي'], p: { type: 'zoom', amount: 90, scale: 130, glow: 30, easing: 'expo' } },
        { n: ['Spin melt', 'ذوبان دوّار'], p: { type: 'spin', amount: 80, scale: 96, glow: 40 } }
      ]
    },

    // ---------------------------------------------------------------- 3D transitions
    flip3d: {
      sec: 'trans.3d', need: 'layers', preview: 'ui',
      icon: '<path d="M12 3v18" opacity=".45"/><path d="M12 5L5 7.5v9L12 19"/><path d="M12 5l7 2.5v9L12 19" opacity=".55"/>',
      name: ['Flip 3D', 'القلب ثلاثي الأبعاد'],
      kw: ['flip 3d card turn door swing fold hinge rotate y x perspective transition', 'قلب ثلاثي الابعاد بطاقة باب طي مفصلة دوران منظور انتقال'],
      desc: ['Real 3D: the layer flips in round its centre, swings open like a door from its left or right edge, or folds down from its top or bottom edge, with an optional push back in depth. It turns the layer 3D; removing it turns it back.',
        'ثلاثي الأبعاد حقيقي: الطبقة تنقلب حول مركزها، أو تنفتح مثل الباب من طرفها الأيسر أو الأيمن، أو تنطوي من الأعلى أو الأسفل، مع دفع اختياري للخلف في العمق. تحوّل الطبقة إلى 3D، وإزالة الأداة ترجعها كما كانت.'],
      extras: [PLAYHEAD],
      c: A({
        style: { ar: 'النوع', ui: 'chips', items: ['قلب أفقي', 'قلب عمودي', 'باب يسار', 'باب يمين', 'طي من الأعلى', 'طي من الأسفل'] },
        angle: S('الزاوية', -360, 360, 1, '°'),
        reverse: 'عكس الاتجاه',
        push: S('الدفع للخلف', -1000, 2000, 1, 'px', LK),
        fade: { ar: 'تلاشي', group: 'look' }
      }, TRANS_T),
      presets: [
        { n: ['Card flip', 'قلب بطاقة'], p: { style: 'flipY', angle: 180, fade: false, easing: 'back', duration: 0.9 } },
        { n: ['Door open', 'باب'], p: { style: 'doorL', angle: 100, fade: true, easing: 'expo', duration: 1 } },
        { n: ['Fold down', 'طي للأسفل'], p: { style: 'foldT', angle: 90, fade: true, easing: 'back', duration: 0.8 } },
        { n: ['Flip & push', 'قلب ودفع'], p: { style: 'flipY', angle: 90, push: 600, fade: true, easing: 'expo', duration: 0.8 } }
      ]
    },
    cubeTurn: {
      sec: 'trans.3d', need: 'two', preview: 'cubeTurn',
      icon: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" opacity=".55"/>',
      name: ['Cube Turn', 'دوران المكعب'],
      kw: ['cube turn rotate 3d faces slides transition box spin sides', 'مكعب دوران ثلاثي الابعاد وجوه شرائح انتقال صندوق جوانب'],
      desc: ['The selected layers become the faces of a real 3D cube that turns from one to the next: left, right, up or down, holding on each face, with a push back and shading as the faces turn. Put the layers on the same spot.',
        'الطبقات المحددة تصبح وجوه مكعب ثلاثي الأبعاد حقيقي يدور من وجه إلى الذي بعده: لليسار أو لليمين أو للأعلى أو للأسفل، مع ثبات على كل وجه، ودفع للخلف وتظليل أثناء الدوران. ضع الطبقات في نفس المكان.'],
      extras: [ORDER, PLAYHEAD],
      c: {
        direction: { ar: 'الاتجاه', ui: 'chips', items: ['يسار', 'يمين', 'أعلى', 'أسفل'] },
        hold: S('مدة الثبات', 0, 10, 0.05, 's', T),
        duration: S('مدة الدوران', 0.1, 3, 0.05, 's', T),
        easing: { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' },
        push: S('الدفع للخلف', 0, 100, 1, '%', LK),
        shade: S('التظليل', 0, 100, 1, '%', LK),
        loop: 'تكرار (الرجوع للوجه الأول)',
        start: START
      },
      presets: [
        { n: ['Slides', 'شرائح'], p: { direction: 'left', hold: 1.5, duration: 0.9, easing: 'inout', push: 20, shade: 40 } },
        { n: ['Snappy', 'سريع'], p: { direction: 'left', hold: 1, duration: 0.5, easing: 'expo', push: 10, shade: 30 } },
        { n: ['Roll up', 'لف للأعلى'], p: { direction: 'up', hold: 1.2, duration: 0.8, easing: 'back', push: 25 } },
        { n: ['Loop', 'تكرار'], p: { direction: 'right', hold: 1.2, duration: 0.8, loop: true } }
      ]
    },
    pageCurl: {
      sec: 'trans.3d', need: 'layers', preview: 'ui',
      icon: '<path d="M5 3h14v11l-6 7H5z"/><path d="M19 14h-4.5a1.5 1.5 0 0 0-1.5 1.5V21" opacity=".6"/>',
      name: ['Page Curl', 'طي الصفحة'],
      kw: ['page curl turn peel paper corner book transition fold', 'طي صفحة قلب ورقة زاوية كتاب انتقال تقشير'],
      desc: ['A corner peels the layer away like a sheet of paper (or lays it back down), showing the paper back, with the curl size, arc and light under your control.',
        'زاوية الطبقة تنطوي وتكشف ما تحتها مثل ورقة (أو ترجع لمكانها)، مع ظهر الورقة، والتحكم بحجم الطي وانحناء الحركة والإضاءة.'],
      extras: [PLAYHEAD],
      c: A({
        corner: { ar: 'الزاوية', ui: 'chips', items: ['أسفل يمين', 'أسفل يسار', 'أعلى يمين', 'أعلى يسار'] },
        radius: S('نصف قطر الطي', 5, 300, 1, 'px'),
        arc: S('انحناء الحركة', -50, 50, 1, '%'),
        backOpacity: S('ظهور ظهر الورقة', 0, 100, 1, '%', LK),
        paper: { ar: 'لون الورقة', group: 'look' },
        light: S('اتجاه الضوء', -180, 180, 1, '°', LK)
      }, TRANS_T),
      presets: [
        { n: ['Peel away', 'تقشير'], p: { corner: 'br', mode: 'out', radius: 60, arc: 12, duration: 1.2, easing: 'inout' } },
        { n: ['Book page', 'صفحة كتاب'], p: { corner: 'br', mode: 'out', radius: 90, arc: -20, duration: 1.4 } },
        { n: ['Lay down', 'رجوع الورقة'], p: { corner: 'tl', mode: 'in', radius: 70, arc: 10, duration: 1.1, easing: 'smooth' } }
      ]
    }
  });
})();
