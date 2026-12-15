/* SaaSFlow panel - Keyframes catalogue (2.0): Curve Studio (a graph editor for the selected keys with a curve
 * library), math curves, physics on keys, timing tools and keyframe utilities */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S;
  var curveIs = function (re) { return function (p) { return re.test(String(p.curve || '')); }; };
  var DRIVE = { ar: 'يعتمد على', ui: 'chips', items: ['سرعة الحركة', 'سرعة الوصول'],
    hint: ['Move speed works with eased keys too; arrival speed follows how fast the value really hits the key.', 'سرعة الحركة تعمل حتى مع المفاتيح المنعّمة، وسرعة الوصول تتبع السرعة الحقيقية لحظة الوصول للمفتاح.'] };
  var WHICH = { ar: 'المفاتيح', ui: 'chips', items: ['كل مفتاح', 'آخر مفتاح فقط'] };
  var SNAP = 'المحاذاة للإطارات';
  var PUSH = 'تحريك المفاتيح اللاحقة';

  if (SF.icons) {
    var N = SF.icons.names;
    N.star = '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>';
    N.starOn = '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="currentColor"/>';
    N.copy = '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>';
    N.exportFile = '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>';
    N.importFile = '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 19.5h14"/>';
    N.plus = '<path d="M12 5v14M5 12h14"/>';
    N.close = '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>';
    N.mirror = '<path d="M12 3v2.5M12 9v2.5M12 15v2.5M12 21v-.5"/><path d="M9 7L4 12l5 5zM15 7l5 5-5 5z"/>';
    N.reverse = '<path d="M4 8h13.5L14 4.5M20 16H6.5l3.5 3.5"/>';
    N.target = '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>';
    N.bolt = '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>';
  }

  SF.tools.add({
    // ---------------------------------------------------------------- curves
    smartEase: {
      sec: 'keys.curves', need: 'keys', preview: 'ease', action: 'ease', widget: 'curves',
      icon: '<path d="M4 19.5C11 19.5 13 4.5 20 4.5"/><path d="M4 19.5h5.5M20 4.5h-5.5" opacity=".5"/><circle cx="9.5" cy="19.5" r="1.4" fill="currentColor"/><circle cx="14.5" cy="4.5" r="1.4" fill="currentColor"/>',
      name: ['Curve Studio', 'استوديو المنحنيات'],
      kw: ['curve studio graph editor ease easing bezier speed velocity influence keyframes presets library flow cubic-bezier overshoot',
        'استوديو المنحنيات محرر الجراف تنعيم بيزيه سرعة تأثير مفاتيح كيفريم بريست مكتبة تجاوز'],
      desc: ['Draw the speed of the selected keyframes on a value or speed graph, or pick one of almost fifty ready curves. Read a curve back from your keys, keep favourites, save and share your own, and apply live while you drag. Overshooting curves on Position split X and Y for you.',
        'ارسم سرعة المفاتيح المحددة على جراف القيمة أو السرعة، أو اختر من قرابة خمسين منحنى جاهز. اقرأ المنحنى من مفاتيحك، احفظ المفضلة، احفظ منحنياتك وشاركها، وطبّق مباشرة أثناء السحب. المنحنيات التي تتجاوز الهدف على الموضع تفصل X و Y تلقائيًا.'],
      onResult: function (r, api) { if (r && r.ok) { addRecent(curveOfP(api.p())); } },
      c: {}
    },
    mathEase: {
      sec: 'keys.curves', need: 'keys', preview: 'ui',
      icon: '<path d="M3 20C8 20 8.5 6 12.5 6c2 0 2.2 3.4 3.6 3.4S18 7.2 19.2 7.2 20.4 8 21 8"/><path d="M3 6h18" opacity=".3"/>',
      name: ['Math Curves', 'منحنيات رياضية'],
      kw: ['math curves elastic bounce back spring steps smoother easing overshoot wobble keyframes expression',
        'منحنيات رياضية مطاطي ارتداد تجاوز زنبرك خطوات تنعيم اهتزاز مفاتيح تعبير'],
      desc: ['Curves a bezier handle cannot draw: elastic, bounce, back, spring, steps and smoother-step, played between your keys by an expression. Keys stay where they are, so you can still move them or change the curve any time.',
        'منحنيات لا يرسمها مقبض البيزيه: مطاطي، ارتداد، تجاوز، زنبرك، خطوات وتنعيم فائق، تعمل بين مفاتيحك عبر تعبير برمجي. المفاتيح تبقى مكانها، فتقدر تحركها أو تغيّر المنحنى متى شئت.'],
      c: {
        curve: { ar: 'المنحنى', items: ['مطاطي عند الوصول', 'مطاطي عند الانطلاق', 'مطاطي بالطرفين', 'ارتداد عند الوصول', 'ارتداد عند الانطلاق', 'ارتداد بالطرفين',
          'تجاوز عند الوصول', 'سحب للخلف عند الانطلاق', 'سحب وتجاوز', 'زنبرك', 'خطوات', 'تنعيم فائق'] },
        amount: S('القوة', 0, 100, 1, '%', { vis: function (p) { return !/^(steps|smoother)$/.test(p.curve); } }),
        count: S('العدد', 1, 12, 1, '', { vis: function (p) { return !/^(back|smoother)/.test(p.curve); },
          hint: ['Wobbles for elastic and spring, bounces for bounce, steps for steps.', 'عدد التذبذبات للمطاطي والزنبرك، والارتدادات للارتداد، والخطوات للخطوات.'] }),
        segments: { ar: 'بين المفاتيح', ui: 'chips', items: ['كل المقاطع', 'أول مقطع', 'آخر مقطع'] }
      }
    },

    // ---------------------------------------------------------------- physics on keys
    overshoot: {
      sec: 'keys.physics', need: 'keys', preview: 'ui',
      icon: '<path d="M3 19c5 0 6-15 10-15 3 0 3 5 5 5 1.4 0 2-1 3-1"/><path d="M3 8h18" opacity=".35" stroke-dasharray="2 2.5"/>',
      name: ['Overshoot', 'التجاوز المرن'],
      kw: ['overshoot inertia elastic wobble settle keyframes physics', 'تجاوز قصور ذاتي مرن تذبذب استقرار مفاتيح فيزياء'],
      desc: ['After each key the value runs past it and settles back with a fading wobble, sized by how fast it arrived. Works on any animated property: position, scale, rotation, opacity, effects.',
        'بعد كل مفتاح تتجاوز القيمة هدفها ثم ترجع وتستقر بتذبذب يخفت، بقوة تناسب سرعة وصولها. تعمل على أي خاصية متحركة: الموضع، الحجم، الدوران، الشفافية والتأثيرات.'],
      c: {
        amount: S('القوة', 0, 200, 1, ''), freq: S('التردد', 0.2, 10, 0.1, 'Hz'), decay: S('الخمود', 0.2, 20, 0.1, ''),
        drive: DRIVE, keys: WHICH
      }
    },
    bounceKeys: {
      sec: 'keys.physics', need: 'keys', preview: 'ui',
      icon: '<path d="M3.5 4.5c1.6 0 2.4 15 2.4 15 .9-4.4 2.6-5.6 4.4-5.6s2.9 5.6 2.9 5.6c.8-2.6 1.7-3.1 2.8-3.1s2.2 3.1 2.2 3.1c.5-1.2 1-1.4 1.6-1.4"/><path d="M2.5 20.5h19" opacity=".4"/>',
      name: ['Key Bounce', 'ارتداد المفاتيح'],
      kw: ['bounce ball floor rebound keyframes physics gravity', 'ارتداد كرة أرض ارتطام مفاتيح فيزياء جاذبية'],
      desc: ['The value hits its key and bounces back like a ball on the floor, a little lower and quicker each time.',
        'القيمة تصطدم بمفتاحها وترتد مثل كرة على الأرض، وكل ارتداد أقصر وأسرع من الذي قبله.'],
      c: {
        elasticity: S('المرونة', 0, 95, 1, '%'), time: S('مدة أول ارتداد', 0.05, 2, 0.01, 's'), bounces: S('عدد الارتدادات', 1, 12, 1, ''),
        drive: DRIVE, keys: WHICH
      }
    },
    elasticEnd: {
      sec: 'keys.physics', need: 'keys', preview: 'ui',
      icon: '<path d="M3 19.5C8 19.5 9.6 5.5 13.4 5.5c2.1 0 2.3 4.9 4.1 4.9 1.3 0 1.8-1.4 3.5-1.4"/><path d="M3 9h18" opacity=".35" stroke-dasharray="2 2.5"/><path d="M11.2 3v18" opacity=".3"/><circle cx="21" cy="9" r="1.4" fill="currentColor"/>',
      name: ['Elastic End', 'النهاية المرنة'],
      kw: ['elastic end overshoot settle bounce rebound end of motion finish landing strength wobble keyframes physics ease',
        'النهاية المرنة اوفرشوت أوفرشوت تجاوز نهاية الحركة استقرار ارتداد هبوط قوة تذبذب مفاتيح فيزياء'],
      desc: ['At the end of the move the layer runs past its key by the strength you set (a share of the move: 20% is a fifth of the way) and settles back in shrinking swings, or rebounds off the key like a ball. It looks right with eased keys too, and it rests when the duration is over, or on the key itself. It never moves faster than three times the move itself: a duration too short for the strength takes a little longer instead of jumping.',
        'في نهاية الحركة تتجاوز الطبقة مفتاحها بالقوة التي تحددها (نسبة من مسافة الحركة: 20% تعني خُمس المسافة) ثم ترجع وتستقر بتذبذبات تصغر، أو ترتد عن المفتاح مثل كرة. تعمل بشكل صحيح حتى مع المفاتيح المنعّمة، وتستقر عند نهاية المدة أو عند المفتاح نفسه. ولا تتحرك أبدًا أسرع من ثلاثة أضعاف سرعة الحركة نفسها: إذا كانت المدة قصيرة جدًا على القوة تطول قليلًا بدل أن تقفز.'],
      c: {
        style: { ar: 'النوع', ui: 'chips', items: ['مرن', 'ارتداد'],
          hint: ['Elastic swings past the key and back; Bounce rebounds off it and never passes it.', 'المرن يتجاوز المفتاح ثم يرجع، والارتداد يرتد عنه ولا يتجاوزه أبدًا.'] },
        strength: S('القوة', 0, 100, 1, '%', { hint: ['How far past the key it goes (or back off it), as a share of the move.', 'مقدار التجاوز (أو الارتداد) كنسبة من مسافة الحركة.'] }),
        swings: S('عدد التذبذبات', 1, 10, 1, '', { hint: ['Swings past the key for Elastic, rebounds for Bounce. A very strong settle with no time for all of them leaves out the last, smallest ones.', 'عدد مرات التجاوز للمرن، وعدد الارتدادات للارتداد. إذا كانت القوة كبيرة جدًا ولا يكفي الوقت لكلها تُحذف آخر التذبذبات وأصغرها.'] }),
        duration: S('المدة', 0.1, 4, 0.05, 's', { hint: ['How long it takes to come to rest once it reaches the key. Too short for the strength, it takes a little longer, so that nothing jumps.', 'الوقت الذي تحتاجه لتستقر بعد أن تصل للمفتاح. إذا كانت قصيرة جدًا على القوة تطول قليلًا حتى لا تقفز الحركة.'] }),
        decay: S('التلاشي', 0, 100, 1, '%', { hint: ['How much smaller each swing is than the one before.', 'كم يصغر كل تذبذب عن الذي قبله.'] }),
        timing: { ar: 'التوقيت', ui: 'chips', items: ['بعد المفتاح', 'عند المفتاح'],
          hint: ['After the Key settles after it; On the Key plays the move a little faster so that it rests on the key itself.', 'بعد المفتاح: يستقر بعده. عند المفتاح: تتسارع الحركة قليلًا لتستقر عند المفتاح نفسه.'] },
        keys: WHICH
      }
    },
    springKeys: {
      sec: 'keys.physics', need: 'keys', preview: 'ui',
      icon: '<path d="M2.5 12h2.2l1.7-4.5 3 9 3-9 3 9 2.2-4.5h1.7"/><circle cx="21" cy="12" r="1.6" fill="currentColor"/>',
      name: ['Spring', 'الزنبرك'],
      kw: ['spring follow lag damped physics smooth keyframes', 'زنبرك متابعة تأخير تخميد فيزياء ناعم مفاتيح'],
      desc: ['A real spring pulls the value toward your keys: it lags a little, overshoots and settles, and never jumps, even when keys are close together.',
        'زنبرك حقيقي يسحب القيمة نحو مفاتيحك: يتأخر قليلًا ثم يتجاوز ويستقر، وبدون قفزات حتى لو كانت المفاتيح قريبة من بعض.'],
      c: { freq: S('السرعة', 0.3, 8, 0.1, 'Hz'), bounce: S('الارتداد', 0, 100, 1, '%') }
    },
    squashStretch: {
      sec: 'keys.physics', need: 'layers', preview: 'ui',
      icon: '<ellipse cx="7.5" cy="16.5" rx="5" ry="2.8"/><ellipse cx="17" cy="9" rx="2.6" ry="5.2" opacity=".6"/><path d="M2 20.5h20" opacity=".4"/>',
      name: ['Squash & Stretch', 'المط والانضغاط'],
      kw: ['squash stretch scale velocity cartoon bounce motion volume', 'مط انضغاط حجم سرعة كرتون ارتداد حركة'],
      desc: ['The layer stretches along its motion while Position moves fast and squashes when it stops, keeping its volume. Animate Position, then apply.',
        'الطبقة تتمدد باتجاه حركتها حين يتحرك الموضع بسرعة وتنضغط عند التوقف، مع الحفاظ على حجمها. حرّك الموضع (Position) ثم طبّق.'],
      c: {
        stretch: S('التمدد', 0, 100, 1, '%'), impact: S('الانضغاط عند التوقف', 0, 100, 1, '%'),
        speed: S('سرعة التمدد الكامل', 50, 6000, 10, 'px/s', { group: 'settings', hint: ['The speed at which the stretch reaches its full amount.', 'السرعة التي يصل عندها التمدد لكامل قوته.'] })
      }
    },

    // ---------------------------------------------------------------- timing
    retime: {
      sec: 'keys.timing', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M3.5 12h17M7 8.5L3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5"/><path d="M10 5v14M14 5v14" opacity=".4"/>',
      name: ['Time Stretch', 'تمديد الوقت'],
      kw: ['time stretch retime speed up slow down scale keyframes faster slower duration', 'تمديد الوقت تسريع تبطيء مدة مفاتيح اسرع ابطأ'],
      desc: ['Makes the selected keys faster or slower by a percentage, around the first key, the last key, the playhead or the centre. Curves keep their shape and later keys can move along.',
        'تسرّع أو تبطّئ المفاتيح المحددة بنسبة مئوية، حول أول مفتاح أو آخر مفتاح أو مؤشر الوقت أو المنتصف. المنحنيات تحافظ على شكلها والمفاتيح اللاحقة تتحرك معها.'],
      runLabel: ['Stretch the keys', 'مدّد المفاتيح'],
      c: {
        amount: S('المدة الجديدة', 10, 400, 1, '%', { hint: ['50% plays twice as fast, 200% twice as slow.', '٥٠٪ أسرع بمرتين، و٢٠٠٪ أبطأ بمرتين.'] }),
        pivot: { ar: 'حول', ui: 'chips', items: ['أول مفتاح', 'آخر مفتاح', 'مؤشر الوقت', 'المنتصف'] },
        ripple: PUSH, snap: SNAP
      }
    },
    reverseKeys: {
      sec: 'keys.timing', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M4 8h13.5L14 4.5M20 16H6.5l3.5 3.5"/>',
      name: ['Reverse Keys', 'عكس المفاتيح'],
      kw: ['reverse keys backwards flip time keyframes', 'عكس مفاتيح للخلف قلب زمن'],
      desc: ['Plays the selected keys backwards in the same time span, with their eases flipped so the motion still feels right.',
        'تعكس المفاتيح المحددة في نفس المدة، مع قلب التنعيم لتبقى الحركة طبيعية.'],
      runLabel: ['Reverse the keys', 'اعكس المفاتيح'],
      c: {}
    },
    mirrorKeys: {
      sec: 'keys.timing', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M3 18.5C6 18.5 7 6 12 6s6 12.5 9 12.5"/><path d="M12 3v18" opacity=".35" stroke-dasharray="2 2.5"/>',
      name: ['Go And Back', 'ذهاب وعودة'],
      kw: ['go and back mirror ping pong return out animation copy reverse keyframes', 'ذهاب عودة مرآة رجوع حركة خروج نسخ عكس مفاتيح'],
      desc: ['Adds the way back: a reversed copy of the selected keys after them, with a hold in between. One click turns an intro into an intro and outro.',
        'تضيف طريق العودة: نسخة معكوسة من المفاتيح المحددة بعدها مع توقف بينهما. بنقرة واحدة تصبح حركة الدخول دخولًا وخروجًا.'],
      runLabel: ['Add the way back', 'أضف العودة'],
      c: { hold: S('مدة التوقف', 0, 240, 1, 'f', { group: 'settings' }), push: PUSH }
    },
    staggerKeys: {
      sec: 'keys.timing', need: 'animated', preview: 'ui', action: true,
      icon: '<rect x="3" y="4.5" width="9" height="3" rx="1.5"/><rect x="7" y="10.5" width="9" height="3" rx="1.5" opacity=".75"/><rect x="11" y="16.5" width="9" height="3" rx="1.5" opacity=".5"/>',
      name: ['Stagger Keys', 'تتابع المفاتيح'],
      kw: ['stagger offset sequence cascade delay layers keyframes one after another', 'تتابع إزاحة تسلسل تأخير طبقات مفاتيح واحد بعد الآخر'],
      desc: ['Offsets the keys of each selected layer by a few frames so they start one after another: in selection order, top to bottom, from the centre or at random, evenly or bunched up.',
        'تزيح مفاتيح كل طبقة محددة بعدد إطارات لتبدأ واحدة بعد الأخرى: حسب ترتيب التحديد، من الأعلى للأسفل، من المنتصف أو عشوائيًا، بتوزيع متساوٍ أو متقارب.'],
      runLabel: ['Stagger', 'وزّع بالتتابع'],
      c: {
        offset: S('الإزاحة', -60, 60, 1, 'f'),
        order: { ar: 'الترتيب', ui: 'chips', items: ['حسب التحديد', 'من الأعلى للأسفل', 'من الأسفل للأعلى', 'من المنتصف', 'عشوائي'] },
        what: { ar: 'المفاتيح', ui: 'chips', items: ['كل المفاتيح', 'المحددة فقط'] },
        spacing: { ar: 'التوزيع', ui: 'chips', items: ['متساوٍ', 'متقارب ثم متباعد', 'متباعد ثم متقارب'] },
        seed: S('البذرة العشوائية', 0, 999, 1, '', { vis: function (p) { return p.order === 'random'; } }),
        snap: SNAP
      }
    },
    alignKeys: {
      sec: 'keys.timing', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M5 3v18"/><rect x="5" y="5" width="12" height="3" rx="1.5"/><rect x="5" y="10.5" width="8" height="3" rx="1.5" opacity=".7"/><rect x="5" y="16" width="14" height="3" rx="1.5" opacity=".5"/>',
      name: ['Align Keys', 'محاذاة المفاتيح'],
      kw: ['align keys playhead in point out point start sync line up keyframes', 'محاذاة مفاتيح مؤشر الوقت بداية نهاية مزامنة'],
      desc: ['Moves the selected keys so they start (or end) at the playhead, the layer’s in or out point, or the start of the comp, together or each property on its own.',
        'تنقل المفاتيح المحددة لتبدأ (أو تنتهي) عند مؤشر الوقت أو بداية الطبقة أو نهايتها أو بداية التركيبة، معًا أو كل خاصية لوحدها.'],
      runLabel: ['Align the keys', 'حاذِ المفاتيح'],
      c: {
        to: { ar: 'إلى', ui: 'chips', items: ['مؤشر الوقت', 'بداية الطبقة', 'نهاية الطبقة', 'بداية التركيبة'] },
        edge: { ar: 'المفتاح', ui: 'chips', items: ['أول مفتاح محدد', 'آخر مفتاح محدد'] },
        together: 'الحفاظ على التوقيت بينها', snap: SNAP
      }
    },
    randomKeys: {
      sec: 'keys.timing', need: 'animated', preview: 'ui', action: true,
      icon: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
      name: ['Randomize Keys', 'عشوائية المفاتيح'],
      kw: ['randomize random jitter offset organic keyframes timing values', 'عشوائي عشوائية اهتزاز إزاحة طبيعي مفاتيح توقيت قيم'],
      desc: ['Shifts keys by a random few frames and nudges their values, per layer or per key, for an organic, less mechanical feel. The seed gives the same result again.',
        'تزيح المفاتيح بعدد عشوائي من الإطارات وتغيّر قيمها قليلًا، لكل طبقة أو لكل مفتاح، لحركة طبيعية أقل آلية. نفس البذرة تعطي نفس النتيجة.'],
      runLabel: ['Randomize', 'طبّق العشوائية'],
      c: {
        time: S('إزاحة الوقت', 0, 30, 1, 'f'), value: S('تغيير القيم', 0, 50, 1, '%'),
        mode: { ar: 'التوقيت', ui: 'chips', items: ['لكل طبقة', 'لكل مفتاح'] },
        seed: S('البذرة العشوائية', 0, 999, 1, ''), snap: SNAP
      }
    },
    stopMotion: {
      sec: 'keys.timing', need: 'keys', preview: 'ui',
      icon: '<path d="M3 20h4.5v-5h4.5v-5h4.5V5H21"/><circle cx="21" cy="5" r="1.4" fill="currentColor"/>',
      name: ['Stop Motion', 'ستوب موشن'],
      kw: ['stop motion frame rate choppy on twos posterize time step anime hand made', 'ستوب موشن عدد الإطارات تقطيع خطوات انمي يدوي'],
      desc: ['Plays the animation at a lower frame rate, like stop-motion or animation on twos, with an optional hand-made wobble on every new frame.',
        'تعرض الحركة بعدد إطارات أقل، مثل الستوب موشن أو الرسوم المتحركة اليدوية، مع اهتزاز يدوي خفيف اختياري في كل إطار جديد.'],
      c: { fps: S('عدد الإطارات بالثانية', 1, 30, 1, 'fps'), wobble: S('الاهتزاز اليدوي', 0, 100, 1, '%') }
    },

    // ---------------------------------------------------------------- utilities
    bakeKeys: {
      sec: 'keys.utils', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M8.5 4C6.5 4 6.5 6 6.5 8s-2 4-2 4 2 0 2 4 0 4 2 4"/><path d="M16 8.5l3.5 3.5-3.5 3.5-3.5-3.5z"/>',
      name: ['Bake Keys', 'تحويل لمفاتيح'],
      kw: ['bake keys convert expression to keyframes rig freeze', 'تحويل تعبير الى مفاتيح تثبيت بيك'],
      desc: ['Turns an expression (or a SaaSFlow rig) on the selected properties into real keyframes, then switches the expression off. Optional thinning keeps the motion with far fewer keys.',
        'تحوّل التعبير البرمجي (أو أداة SaaSFlow) على الخصائص المحددة إلى مفاتيح حقيقية ثم توقف التعبير. ويمكن تقليل المفاتيح مع الحفاظ على شكل الحركة.'],
      runLabel: ['Bake to keyframes', 'حوّل إلى مفاتيح'],
      c: {
        range: { ar: 'المدى', ui: 'chips', items: ['منطقة العمل', 'مدة الطبقة', 'التركيبة كاملة'] },
        step: S('مفتاح كل', 1, 10, 1, 'f'), simplify: 'تقليل المفاتيح بعد التحويل',
        tolerance: S('نسبة السماح', 0.05, 10, 0.05, '%', { vis: function (p) { return !!p.simplify; } })
      }
    },
    reduceKeys: {
      sec: 'keys.utils', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M3 17C8 17 9 7 14 7s4.5 6 7 6" opacity=".5"/><path d="M3 17l2-2 2 2-2 2zM12.5 7l2-2 2 2-2 2z"/>',
      name: ['Simplify Keys', 'تقليل المفاتيح'],
      kw: ['simplify reduce thin decimate keyframes clean tracking data smooth', 'تقليل تبسيط حذف مفاتيح تنظيف تتبع تنعيم'],
      desc: ['Removes the keys the motion does not need (within a tolerance), then smooths what is left. Great after baking or tracking.',
        'تحذف المفاتيح غير الضرورية للحركة (ضمن نسبة سماح) ثم تنعّم الباقي. مفيدة بعد التحويل لمفاتيح أو بعد التتبع.'],
      runLabel: ['Simplify', 'قلّل المفاتيح'],
      c: { tolerance: S('نسبة السماح', 0.1, 20, 0.1, '%'), smooth: { ar: 'تنعيم المفاتيح المتبقية', group: 'settings' } }
    },
    keyType: {
      sec: 'keys.utils', need: 'keys', preview: 'ui', action: true,
      icon: '<path d="M7.5 7l4 5-4 5-4-5z"/><rect x="14" y="8" width="7" height="8" rx="1.2"/>',
      name: ['Key Type', 'نوع المفاتيح'],
      kw: ['key type interpolation linear bezier auto continuous hold rove roving spatial path straight curved', 'نوع المفاتيح خطي بيزيه تلقائي مستمر ثابت هولد متنقل مسار مستقيم منحني'],
      desc: ['Sets the selected keys to linear, bezier, auto bezier, continuous, hold or roving, or makes their motion path straight or curved, all at once.',
        'تحوّل المفاتيح المحددة إلى خطي أو بيزيه أو بيزيه تلقائي أو مستمر أو ثابت (Hold) أو متنقل عبر الزمن، أو تجعل مسار الحركة مستقيمًا أو منحنيًا، دفعة واحدة.'],
      runLabel: ['Set the key type', 'غيّر النوع'],
      c: {
        kind: { ar: 'النوع', items: ['خطي', 'بيزيه', 'بيزيه تلقائي', 'بيزيه مستمر', 'ثابت (Hold)', 'متنقل عبر الزمن', 'مسار مستقيم', 'مسار منحني'] },
        side: { ar: 'الجهة', ui: 'chips', items: ['الدخول والخروج', 'الدخول فقط', 'الخروج فقط'], vis: function (p) { return /^(linear|bezier|hold)$/.test(p.kind); } }
      }
    }
  });

  // ------------------------------------------------------------------ Curve Studio: the curves
  var Y_MIN = -3, Y_MAX = 4; // the host keeps handles in this range
  var DEF_CURVE = [0.75, 0, 0.25, 1];
  function clampN(v, a, b) { return Math.min(Math.max(v, a), b); }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function numOr(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function curveOfP(p) {
    return [clampN(numOr(p.x1, 0.75), 0, 1), clampN(numOr(p.y1, 0), Y_MIN, Y_MAX), clampN(numOr(p.x2, 0.25), 0, 1), clampN(numOr(p.y2, 1), Y_MIN, Y_MAX)];
  }
  function sameCurve(a, b) { for (var i = 0; i < 4; i++) { if (Math.abs(a[i] - b[i]) > 0.006) { return false; } } return true; }
  function bezText(c) { return 'cubic-bezier(' + c.map(function (v) { return String(r3(v)); }).join(', ') + ')'; }
  // the first four numbers of a text: "cubic-bezier(.4, 0, .2, 1)", "0.4 0 0.2 1", "[0.4,0,0.2,1]"
  function parseCurve(s) {
    var m = String(s || '').replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); }).match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi);
    if (!m || m.length < 4) { return null; }
    var c = m.slice(0, 4).map(Number);
    for (var i = 0; i < 4; i++) { if (!isFinite(c[i])) { return null; } }
    return [clampN(c[0], 0, 1), clampN(c[1], Y_MIN, Y_MAX), clampN(c[2], 0, 1), clampN(c[3], Y_MIN, Y_MAX)];
  }
  // the bezier and its slope at parameter s (ends at 0 and 1)
  function bz(a, b, s) { var u = 1 - s; return 3 * u * u * s * a + 3 * u * s * s * b + s * s * s; }
  function dbz(a, b, s) { var u = 1 - s; return 3 * u * u * a + 6 * u * s * (b - a) + 3 * s * s * (1 - b); }
  // speed along the curve (1 = the move's average speed) as [x, speed]
  function speedPts(c, n) {
    var out = [];
    for (var i = 0; i <= n; i++) {
      var s = i / n, dx = dbz(c[0], c[2], s), dy = dbz(c[1], c[3], s);
      out.push([bz(c[0], c[2], s), dx > 1e-4 ? dy / dx : (dy >= 0 ? 1e4 : -1e4)]);
    }
    return out;
  }
  function speedOut(c) { return c[0] > 1e-4 ? c[1] / c[0] : (c[1] >= 0 ? 1e4 : -1e4); }
  function speedIn(c) { return c[2] < 1 - 1e-4 ? (1 - c[3]) / (1 - c[2]) : (c[3] <= 1 ? 1e4 : -1e4); }

  // the library: [id, English, Arabic, category, curve]; the classic families are the well known Penner
  // equations as cubic-bezier approximations, the rest are SaaSFlow's own
  var LIB = [
    ['easy', 'Easy Ease', 'Easy Ease', 'basic', [0.333, 0, 0.667, 1]],
    ['easyIn', 'Easy Ease In', 'تنعيم الوصول', 'basic', [0.333, 0.333, 0.667, 1]],
    ['easyOut', 'Easy Ease Out', 'تنعيم الانطلاق', 'basic', [0.333, 0, 0.667, 0.667]],
    ['smooth', 'Smooth', 'ناعم', 'basic', [0.75, 0, 0.25, 1]],
    ['snappy', 'Snappy', 'حاد', 'basic', [0.9, 0, 0.1, 1]],
    ['linear', 'Linear', 'خطي', 'basic', [0.333, 0.333, 0.667, 0.667]]
  ];
  [['sine', 'Sine', [0.12, 0, 0.39, 0], [0.61, 1, 0.88, 1], [0.37, 0, 0.63, 1]],
    ['quad', 'Quad', [0.11, 0, 0.5, 0], [0.5, 1, 0.89, 1], [0.45, 0, 0.55, 1]],
    ['cubic', 'Cubic', [0.32, 0, 0.67, 0], [0.33, 1, 0.68, 1], [0.65, 0, 0.35, 1]],
    ['quart', 'Quart', [0.5, 0, 0.75, 0], [0.25, 1, 0.5, 1], [0.76, 0, 0.24, 1]],
    ['quint', 'Quint', [0.64, 0, 0.78, 0], [0.22, 1, 0.36, 1], [0.83, 0, 0.17, 1]],
    ['expo', 'Expo', [0.7, 0, 0.84, 0], [0.16, 1, 0.3, 1], [0.87, 0, 0.13, 1]],
    ['circ', 'Circ', [0.55, 0, 1, 0.45], [0, 0.55, 0.45, 1], [0.85, 0, 0.15, 1]],
    ['back', 'Back', [0.36, 0, 0.66, -0.56], [0.34, 1.56, 0.64, 1], [0.68, -0.6, 0.32, 1.6]]
  ].forEach(function (f) {
    LIB.push([f[0] + 'In', f[1] + ' In', f[1] + ' تسارع', 'classic', f[2]]);
    LIB.push([f[0] + 'Out', f[1] + ' Out', f[1] + ' تباطؤ', 'classic', f[3]]);
    LIB.push([f[0] + 'InOut', f[1] + ' In-Out', f[1] + ' تسارع وتباطؤ', 'classic', f[4]]);
  });
  LIB.push(
    ['uiStandard', 'Standard', 'قياسي', 'ui', [0.4, 0, 0.2, 1]],
    ['uiEnter', 'Enter', 'دخول عنصر', 'ui', [0, 0, 0.2, 1]],
    ['uiExit', 'Exit', 'خروج عنصر', 'ui', [0.4, 0, 1, 1]],
    ['uiEmph', 'Emphasized', 'بارز', 'ui', [0.2, 0, 0, 1]],
    ['uiSwift', 'Swift', 'سريع', 'ui', [0.55, 0, 0.1, 1]],
    ['uiSoft', 'Soft', 'هادئ', 'ui', [0.25, 0.1, 0.25, 1]],
    ['uiPop', 'Pop', 'قفزة', 'ui', [0.175, 0.885, 0.32, 1.275]],
    ['cWhip', 'Whip Pan', 'سحبة سريعة', 'cine', [0.95, 0, 0.05, 1]],
    ['cGlide', 'Glide', 'انزلاق', 'cine', [0.65, 0.05, 0.36, 1]],
    ['cDolly', 'Dolly', 'دولي', 'cine', [0.45, 0.05, 0.15, 1]],
    ['cDrift', 'Long Drift', 'انجراف طويل', 'cine', [0.05, 0.7, 0.1, 1]],
    ['cImpact', 'Impact', 'اصطدام', 'cine', [0.8, 0, 1, 1]],
    ['cHeavy', 'Heavy Lift', 'رفع ثقيل', 'cine', [0.85, 0, 0.35, 1]],
    ['cRamp', 'Speed Ramp', 'سريع-بطيء-سريع', 'cine', [0.1, 0.9, 0.9, 0.1]],
    ['eSoftOver', 'Soft Overshoot', 'تجاوز ناعم', 'expr', [0.3, 1.35, 0.6, 1]],
    ['eBigOver', 'Big Overshoot', 'تجاوز قوي', 'expr', [0.25, 1.9, 0.5, 1]],
    ['eAnticipate', 'Anticipate', 'تحضير', 'expr', [0.6, -0.28, 0.735, 0.045]],
    ['eAntiOver', 'Anticipate + Overshoot', 'تحضير وتجاوز', 'expr', [0.68, -0.55, 0.27, 1.55]]
  );
  var CATS = [['all', 'All', 'الكل'], ['fav', '★', '★'], ['mine', 'Mine', 'منحنياتي'], ['recent', 'Recent', 'الأخيرة'], ['basic', 'Basic', 'أساسية'],
    ['classic', 'Classic', 'كلاسيكية'], ['ui', 'UI', 'الواجهات'], ['cine', 'Cinematic', 'سينمائية'], ['expr', 'Expressive', 'تعبيرية']];

  // what the panel keeps between sessions
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('saasflow.curves.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('saasflow.curves.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function userList() {
    var a = store.get('user', []);
    return Array.isArray(a) ? a.filter(function (u) { return u && typeof u.name === 'string' && Array.isArray(u.c) && u.c.length === 4; }) : [];
  }
  function addRecent(c) {
    var list = store.get('recent', []);
    if (!Array.isArray(list)) { list = []; }
    list = list.filter(function (x) { return Array.isArray(x) && x.length === 4 && !sameCurve(x, c); });
    list.unshift(c.map(r3));
    store.set('recent', list.slice(0, 12));
  }

  // what Curve Studio says in Premiere Pro, where it works on the selected clips' keys
  var TX_PP = {
    readTip: ['Read the curve between the first two keys of a selected clip', 'اقرأ المنحنى بين أول مفتاحين في مقطع محدد'],
    liveTip: ['Apply to the selected clips’ keys while you edit', 'طبّق على مفاتيح المقاطع المحددة أثناء التعديل'],
    keysOn: ['{n} keys on {p} settings', '{n} مفاتيح على {p} إعدادات'], keysOne: ['{n} keys on 1 setting', '{n} مفاتيح على إعداد واحد'],
    noKeys: ['Select clips with keyframes', 'حدّد مقاطع فيها مفاتيح'], noComp: ['Open a sequence', 'افتح تسلسلًا'],
    readNone: ['Select a clip with two keys on a setting to read their curve.', 'حدّد مقطعًا فيه مفتاحان في نفس الإعداد لقراءة منحناهما.']
  };
  var TX = {
    value: ['Value', 'القيمة'], speed: ['Speed', 'السرعة'],
    read: ['Read keys', 'اقرأ المفاتيح'], readTip: ['Read the curve of the selected keys', 'اقرأ منحنى المفاتيح المحددة'],
    mirror: ['Mirror', 'تماثل'], mirrorTip: ['Make both sides the same', 'اجعل الجهتين متماثلتين'],
    flip: ['Reverse', 'اعكس'], flipTip: ['Swap the start and the end of the curve', 'بدّل بداية المنحنى ونهايته'],
    reset: ['Reset', 'استعادة'],
    live: ['Live', 'مباشر'], liveTip: ['Apply to the selected keys while you edit', 'طبّق على المفاتيح المحددة أثناء التعديل'],
    copy: ['Copy', 'نسخ'], copied: ['Copied {s}', 'تم نسخ {s}'], bezTip: ['Paste a cubic-bezier or four numbers', 'الصق cubic-bezier أو أربعة أرقام'],
    leaving: ['Leaving', 'المغادرة'], arriving: ['Arriving', 'الوصول'], avg: ['avg', 'المتوسط'],
    infl: ['Influence', 'التأثير'], spd: ['Speed', 'السرعة'],
    side: ['Ease', 'التنعيم'], scope: ['Apply to', 'التطبيق على'],
    scopeHint: ['All keys: every key on the selected properties. Whole layers: every animated property of the selected layers.', 'كل المفاتيح: جميع مفاتيح الخصائص المحددة. الطبقات كاملة: كل خاصية متحركة في الطبقات المحددة.'],
    split: ['Separate X and Y to overshoot', 'فصل X و Y للسماح بالتجاوز'],
    splitHint: ['Position on a motion path can’t pass its keys, so SaaSFlow splits it into X and Y first. Off keeps the path and clips the curve.', 'الموضع على مسار حركة لا يتجاوز مفاتيحه، لذلك يفصله SaaSFlow إلى X و Y أولًا. عند الإيقاف يبقى المسار ويُقص المنحنى.'],
    keysOn: ['{n} keys on {p} properties', '{n} مفاتيح على {p} خصائص'], keysOne: ['{n} keys on 1 property', '{n} مفاتيح على خاصية واحدة'],
    noKeys: ['Select keyframes in the timeline', 'حدّد مفاتيح في التايم لاين'], noComp: ['Open a composition', 'افتح تركيبة'],
    layersMode: ['Every animated property of the selected layers', 'كل الخصائص المتحركة في الطبقات المحددة'],
    readNone: ['Select two neighbouring keys to read their curve.', 'حدّد مفتاحين متجاورين لقراءة منحناهما.'],
    readOk: ['Read from {prop}', 'تمت القراءة من {prop}'], readHold: ['Those are hold keys: nothing to read.', 'هذه مفاتيح ثابتة (Hold) ولا يوجد منحنى لقراءته.'],
    library: ['Curve library', 'مكتبة المنحنيات'], search: ['Search curves…', 'ابحث في المنحنيات…'],
    save: ['Save the current curve', 'احفظ المنحنى الحالي'], name: ['Curve name', 'اسم المنحنى'], myCurve: ['My curve {n}', 'منحناي {n}'],
    saved: ['Saved “{s}”', 'تم حفظ «{s}»'], del: ['Delete', 'حذف'], fav: ['Favourite', 'المفضلة'],
    importF: ['Import curves', 'استيراد منحنيات'], exportF: ['Export my curves', 'تصدير منحنياتي'],
    imported: ['Imported {n} curves', 'تم استيراد {n} منحنى'], exported: ['Saved {n} curves to {s}', 'تم حفظ {n} منحنى في {s}'],
    nothing: ['Save a curve of your own first.', 'احفظ منحنى خاصًا بك أولًا.'], badFile: ['No curves found in that file.', 'لم يُعثر على منحنيات في هذا الملف.'],
    empty: ['No curves match.', 'لا توجد منحنيات مطابقة.'], emptyFav: ['Tap the star on a curve to keep it here.', 'اضغط النجمة على أي منحنى ليظهر هنا.'],
    emptyMine: ['Save your own curves or import a file (JSON, CSS or text with cubic-bezier).', 'احفظ منحنياتك أو استورد ملفًا (JSON أو CSS أو نص فيه cubic-bezier).'],
    emptyRecent: ['Curves you apply show up here.', 'المنحنيات التي تطبقها تظهر هنا.'],
    dbl: ['Click to load a curve, double-click to apply it.', 'انقر لتحميل المنحنى، وانقر مرتين لتطبيقه مباشرة.'],
    cancel: ['Cancel', 'إلغاء']
  };
  var SIDES = [['both', 'Both sides', 'الجهتين'], ['out', 'Leaving', 'عند المغادرة'], ['in', 'Arriving', 'عند الوصول']];
  var SCOPES = [['sel', 'Selected keys', 'المفاتيح المحددة'], ['all', 'All keys', 'كل المفاتيح'], ['layers', 'Whole layers', 'الطبقات كاملة']];

  // the clipboard of a CEP panel: execCommand works where navigator.clipboard is not allowed
  function copyText(s) {
    var ta = document.createElement('textarea');
    ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-100px;opacity:0';
    document.body.appendChild(ta); ta.select();
    var done = false;
    try { done = document.execCommand('copy'); } catch (e) { done = false; }
    document.body.removeChild(ta);
    if (!done && navigator.clipboard) { navigator.clipboard.writeText(s).catch(function () {}); }
  }
  function cleanName(s) { return String(s || '').replace(/^[\s\-$@.#]+/, '').replace(/[\s:=]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40); }
  // every curve a file holds: SaaSFlow's own format, any JSON with four-number arrays, or CSS / text with cubic-bezier()
  function curvesIn(text) {
    var out = [], data = null;
    function add(name, c) { if (c) { out.push({ name: cleanName(name) || bezText(c), c: c.map(r3) }); } }
    function four(a) { return Array.isArray(a) && a.length === 4 && a.every(function (n) { return typeof n === 'number' && isFinite(n); }) && a[0] >= 0 && a[0] <= 1 && a[2] >= 0 && a[2] <= 1; }
    function walk(v, key, depth) {
      if (depth > 8 || out.length >= 500) { return; }
      if (four(v)) { add(key, parseCurve(v.join(' '))); return; }
      if (Array.isArray(v)) { v.forEach(function (x) { walk(x, key, depth + 1); }); return; }
      if (v && typeof v === 'object') {
        var name = typeof v.name === 'string' ? v.name : key, c = v.curve || v.bezier || v.values || v.c;
        if (four(c)) { add(name, parseCurve(c.join(' '))); return; }
        if (typeof c === 'string') { add(name, parseCurve(c)); return; }
        Object.keys(v).forEach(function (k) { if (k !== 'name') { walk(v[k], k, depth + 1); } });
        return;
      }
      if (typeof v === 'string' && /cubic-bezier/i.test(v)) { add(key, parseCurve(v)); }
    }
    try { data = JSON.parse(text); } catch (e) { data = null; }
    if (data !== null) { walk(data, '', 0); }
    if (!out.length) {
      var re = /([^\s:;{}=,()]{1,40})?\s*[:=]?\s*cubic-bezier\(([^)]*)\)/gi, m;
      while ((m = re.exec(String(text))) && out.length < 500) { add(m[1], parseCurve(m[2])); }
    }
    return out;
  }

  // ------------------------------------------------------------------ Curve Studio: the editor
  SF.widgets = SF.widgets || {};
  SF.widgets.curves = function (api) {
    var el = api.el, tx = function (k, v) { var s = api.pick((PP && TX_PP[k]) || TX[k]); if (v) { for (var n in v) { if (v.hasOwnProperty(n)) { s = s.split('{' + n + '}').join(v[n]); } } } return s; };
    var p = api.p(), PP = !!(SF.host && SF.host.app === 'PPRO');
    if (!p.side) { p.side = 'both'; }
    if (!p.scope) { p.scope = 'sel'; }
    if (!p.split) { p.split = 'auto'; }
    var view = store.get('view', 'value') === 'speed' ? 'speed' : 'value';
    var live = { on: !!store.get('live', false), busy: false, dirty: false, errAt: 0 };
    var drag = 0, active = 1, frozen = null, G = null;
    function cur() { return curveOfP(api.p()); }

    var root = el('div', { class: 'cs' });
    // ---------------- the editor group
    var ed = el('div', { class: 'group cs-ed' });
    root.appendChild(ed);
    ed.appendChild(el('div', { class: 'group-title', text: api.t('curve') }));
    var viewSeg = el('div', { class: 'seg' });
    [['value', TX.value], ['speed', TX.speed]].forEach(function (v) {
      viewSeg.appendChild(el('button', { class: view === v[0] ? 'on' : '', text: api.pick(v[1]), onclick: function () { setView(v[0]); } }));
    });
    var liveBtn = el('button', { class: 'tb live' + (live.on ? ' on' : ''), title: tx('liveTip'), html: api.icon('bolt') + '<span>' + api.esc(tx('live')) + '</span>', onclick: function () {
      live.on = !live.on; store.set('live', live.on); liveBtn.classList.toggle('on', live.on);
      if (live.on) { liveKick(); }
    } });
    ed.appendChild(el('div', { class: 'cs-top' }, [viewSeg, liveBtn]));
    var wrap = el('div', { class: 'cs-graph', tabindex: '0' }), cv = el('canvas');
    wrap.appendChild(cv);
    ed.appendChild(wrap);
    var readout = el('div', { class: 'cs-read' });
    ed.appendChild(readout);
    function tb(ic, label, tip, fn) { return el('button', { class: 'tb', title: tip, 'aria-label': tip, html: api.icon(ic) + '<span>' + api.esc(label) + '</span>', onclick: fn }); }
    ed.appendChild(el('div', { class: 'cs-tools' }, [
      tb('target', tx('read'), tx('readTip'), readKeys),
      tb('mirror', tx('mirror'), tx('mirrorTip'), function () { var c = cur(); setCurve([c[0], c[1], 1 - c[0], 1 - c[1]], true); }),
      tb('reverse', tx('flip'), tx('flipTip'), function () { var c = cur(); setCurve([1 - c[2], 1 - c[3], 1 - c[0], 1 - c[1]], true); }),
      tb('reset', tx('reset'), tx('reset'), function () { setCurve(DEF_CURVE.slice(), true); })
    ]));
    var nums = el('div', { class: 'cs-nums' }), numIn = [];
    ['x1', 'y1', 'x2', 'y2'].forEach(function (k, i) {
      var inp = el('input', { class: 'num', type: 'text', inputmode: 'decimal', 'aria-label': k });
      inp.addEventListener('change', function () {
        var v = parseFloat(String(inp.value).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(',', '.'));
        var c = cur();
        if (isFinite(v)) { c[i] = i % 2 ? clampN(v, Y_MIN, Y_MAX) : clampN(v, 0, 1); setCurve(c, true); } else { sync(); }
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { inp.blur(); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          var c = cur();
          c[i] += (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.1 : 0.01);
          c[i] = i % 2 ? clampN(c[i], Y_MIN, Y_MAX) : clampN(c[i], 0, 1);
          setCurve(c, true);
        }
      });
      numIn.push(inp);
      nums.appendChild(el('label', {}, [el('span', { text: k }), inp]));
    });
    ed.appendChild(nums);
    var bezIn = el('input', { class: 'text-in', type: 'text', spellcheck: 'false', title: tx('bezTip'), 'aria-label': tx('bezTip') });
    function takeBez() { var c = parseCurve(bezIn.value); if (c) { setCurve(c, true); } else { sync(); } }
    bezIn.addEventListener('change', takeBez);
    bezIn.addEventListener('paste', function () { setTimeout(takeBez, 0); });
    bezIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { bezIn.blur(); } });
    ed.appendChild(el('div', { class: 'cs-bez' }, [bezIn, el('button', { class: 'icon-btn', title: tx('copy'), 'aria-label': tx('copy'), html: api.icon('copy'), onclick: function () {
      var s = bezText(cur());
      copyText(s);
      api.toast('ok', tx('copied', { s: s }));
    } })]));
    var status = el('div', { class: 'cs-status' }, [el('i'), el('span', { text: '…' })]);
    ed.appendChild(status);

    // ---------------- where it goes
    var opts = el('div', { class: 'group cs-opts' });
    root.appendChild(opts);
    opts.appendChild(el('div', { class: 'group-title', text: api.t('settings') }));
    function segRow(label, items, key, after) {
      var s = el('div', { class: 'seg' });
      items.forEach(function (it) {
        s.appendChild(el('button', { class: api.p()[key] === it[0] ? 'on' : '', text: api.lang() === 'ar' ? it[2] : it[1], onclick: function () {
          api.set(key, it[0]);
          Array.prototype.forEach.call(s.children, function (b, k) { b.classList.toggle('on', items[k][0] === it[0]); });
          if (after) { after(); }
          liveKick();
        } }));
      });
      var row = el('div', { class: 'row' }, [el('div', { class: 'lbl' }, [el('span', { text: label })]), s]);
      opts.appendChild(row);
      return row;
    }
    segRow(tx('side'), SIDES, 'side');
    var scopeRow = segRow(tx('scope'), SCOPES, 'scope', function () { poll(true); api.poll(); });
    scopeRow.appendChild(el('div', { class: 'row-hint', text: tx('scopeHint') }));
    var splitSw = el('button', { class: 'switch', role: 'switch' });
    var splitRow = el('div', { class: 'row' }, [
      el('label', { class: 'lbl', onclick: function (e) {
        e.preventDefault();
        api.set('split', api.p().split === 'off' ? 'auto' : 'off');
        sync();
        liveKick();
      } }, [el('span', { text: tx('split') }), splitSw]),
      el('div', { class: 'row-hint', text: tx('splitHint') })
    ]);
    opts.appendChild(splitRow);
    // Premiere Pro: every key of the selected clips, and Position needs no split (the curve is written frame by frame)
    if (PP) { scopeRow.classList.add('hidden'); }

    // ---------------- the library
    var cat = store.get('cat', 'all'), query = '', saving = false;
    if (!CATS.some(function (c) { return c[0] === cat; })) { cat = 'all'; }
    var lib = el('div', { class: 'group cs-lib' });
    root.appendChild(lib);
    var libHead = el('div', { class: 'group-title' }, [el('span', { text: tx('library') }), el('span', { class: 'sp' }),
      el('button', { class: 'icon-btn mini', title: tx('save'), 'aria-label': tx('save'), html: api.icon('plus'), onclick: function () { saving = !saving; renderSave(); } }),
      el('button', { class: 'icon-btn mini', title: tx('importF'), 'aria-label': tx('importF'), html: api.icon('importFile'), onclick: importCurves }),
      el('button', { class: 'icon-btn mini', title: tx('exportF'), 'aria-label': tx('exportF'), html: api.icon('exportFile'), onclick: exportCurves })]);
    lib.appendChild(libHead);
    var saveBox = el('div', { class: 'cs-save hidden' });
    lib.appendChild(saveBox);
    var searchIn = el('input', { class: 'text-in', type: 'search', placeholder: tx('search'), 'aria-label': tx('search') });
    searchIn.addEventListener('input', function () { query = searchIn.value; renderTiles(); });
    lib.appendChild(el('div', { class: 'cs-search' }, [el('span', { html: api.icon('search') }), searchIn]));
    var catsRow = el('div', { class: 'cs-cats' });
    CATS.forEach(function (c) {
      catsRow.appendChild(el('button', { class: cat === c[0] ? 'on' : '', 'data-cat': c[0], title: c[0] === 'fav' ? tx('fav') : null, text: api.lang() === 'ar' ? c[2] : c[1], onclick: function () { setCat(c[0]); } }));
    });
    lib.appendChild(catsRow);
    var grid = el('div', { class: 'cs-grid' });
    lib.appendChild(grid);
    lib.appendChild(el('div', { class: 'row-hint cs-hint', text: tx('dbl') }));

    function setCat(c) {
      cat = c; store.set('cat', c);
      Array.prototype.forEach.call(catsRow.children, function (b) { b.classList.toggle('on', b.getAttribute('data-cat') === c); });
      renderTiles();
    }
    function favs() { var f = store.get('fav', []); return Array.isArray(f) ? f : []; }
    function entries() {
      var f = favs(), mine = userList().map(function (u) { return { id: u.id, name: u.name, c: u.c, cat: 'mine', user: true }; });
      var built = LIB.map(function (b) { return { id: b[0], name: api.lang() === 'ar' ? b[2] : b[1], alt: b[1] + ' ' + b[2], c: b[4], cat: b[3] }; });
      var list;
      if (cat === 'recent') {
        var all = mine.concat(built);
        var rec = store.get('recent', []);
        list = (Array.isArray(rec) ? rec : []).filter(function (x) { return Array.isArray(x) && x.length === 4; }).map(function (c, i) {
          var known = null;
          all.forEach(function (e) { if (!known && sameCurve(e.c, c)) { known = e; } });
          return { id: 'r' + i, name: known ? known.name : c.map(function (v) { return String(r3(v)); }).join(', '), mono: !known, c: c, cat: 'recent' };
        });
      } else if (cat === 'mine') { list = mine; } else if (cat === 'fav') { list = mine.concat(built).filter(function (e) { return f.indexOf(e.id) >= 0; }); } else if (cat === 'all') { list = mine.concat(built); } else { list = built.filter(function (e) { return e.cat === cat; }); }
      var q = query.trim().toLowerCase();
      if (q) {
        list = list.filter(function (e) {
          var hay = (e.name + ' ' + (e.alt || '') + ' ' + e.cat + ' ' + bezText(e.c)).toLowerCase();
          return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
        });
      }
      return list;
    }
    function miniSvg(c) {
      var lo = Math.min(0, c[1], c[3]), hi = Math.max(1, c[1], c[3]), i, d = '';
      for (i = 0; i <= 24; i++) { var yy = bz(c[1], c[3], i / 24); lo = Math.min(lo, yy); hi = Math.max(hi, yy); }
      var X = function (v) { return (6 + v * 88).toFixed(1); }, Y = function (v) { return (54 - (v - lo) / ((hi - lo) || 1) * 48).toFixed(1); };
      d = 'M' + X(0) + ' ' + Y(0) + 'C' + X(c[0]) + ' ' + Y(c[1]) + ' ' + X(c[2]) + ' ' + Y(c[3]) + ' ' + X(1) + ' ' + Y(1);
      return '<svg viewBox="0 0 100 60" aria-hidden="true"><path class="gd" d="M6 ' + Y(0) + 'H94M6 ' + Y(1) + 'H94"/><path class="ln" d="' + d + '"/></svg>';
    }
    function renderTiles() {
      grid.innerHTML = '';
      var list = entries(), f = favs(), c0 = cur();
      if (!list.length) {
        var msg = cat === 'fav' ? 'emptyFav' : (cat === 'mine' ? 'emptyMine' : (cat === 'recent' ? 'emptyRecent' : 'empty'));
        grid.appendChild(el('div', { class: 'cs-empty', text: tx(query ? 'empty' : msg) }));
        return;
      }
      list.forEach(function (e) {
        var isFav = f.indexOf(e.id) >= 0;
        var tile = el('div', { class: 'cs-tile' + (sameCurve(e.c, c0) ? ' on' : ''), role: 'button', tabindex: '0', 'data-c': e.c.join(','),
          title: e.name + ' · ' + bezText(e.c), html: miniSvg(e.c) });
        tile.appendChild(el('span', { class: 'nm' + (e.mono ? ' mono' : ''), text: e.name }));
        if (cat !== 'recent') {
          tile.appendChild(el('button', { class: 'st' + (isFav ? ' on' : ''), title: tx('fav'), 'aria-label': tx('fav'), html: api.icon(isFav ? 'starOn' : 'star'), onclick: function (ev) {
            ev.stopPropagation();
            var list2 = favs(), k = list2.indexOf(e.id);
            if (k >= 0) { list2.splice(k, 1); } else { list2.push(e.id); }
            store.set('fav', list2);
            renderTiles();
          } }));
        }
        if (e.user) {
          tile.appendChild(el('button', { class: 'del', title: tx('del'), 'aria-label': tx('del'), html: api.icon('close'), onclick: function (ev) {
            ev.stopPropagation();
            store.set('user', userList().filter(function (u) { return u.id !== e.id; }));
            store.set('fav', favs().filter(function (id) { return id !== e.id; }));
            renderTiles();
          } }));
        }
        tile.addEventListener('click', function () { setCurve(e.c.slice(), true); });
        tile.addEventListener('dblclick', function () { setCurve(e.c.slice(), true); if (!live.on) { api.apply(); } });
        tile.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setCurve(e.c.slice(), true); } });
        grid.appendChild(tile);
      });
    }
    function markTiles() {
      var c0 = cur();
      Array.prototype.forEach.call(grid.querySelectorAll('.cs-tile'), function (t) {
        var c = String(t.getAttribute('data-c') || '').split(',').map(Number);
        t.classList.toggle('on', c.length === 4 && sameCurve(c, c0));
      });
    }
    function renderSave() {
      saveBox.innerHTML = '';
      saveBox.classList.toggle('hidden', !saving);
      if (!saving) { return; }
      var inp = el('input', { class: 'text-in', type: 'text', placeholder: tx('name'), value: tx('myCurve', { n: userList().length + 1 }) });
      function done() {
        var name = cleanName(inp.value) || tx('myCurve', { n: userList().length + 1 });
        var list = userList();
        list.push({ id: 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: name, c: cur().map(r3) });
        store.set('user', list);
        saving = false;
        renderSave();
        setCat('mine');
        api.toast('ok', tx('saved', { s: name }));
      }
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { done(); } if (e.key === 'Escape') { saving = false; renderSave(); } });
      saveBox.appendChild(inp);
      saveBox.appendChild(el('button', { class: 'icon-btn', title: tx('save'), 'aria-label': tx('save'), html: api.icon('check'), onclick: done }));
      saveBox.appendChild(el('button', { class: 'icon-btn', title: tx('cancel'), 'aria-label': tx('cancel'), html: api.icon('close'), onclick: function () { saving = false; renderSave(); } }));
      setTimeout(function () { inp.focus(); inp.select(); }, 0);
    }
    function takeText(text) {
      var found = curvesIn(text);
      if (!found.length) { api.toast('warn', tx('badFile')); return; }
      var list = userList(), added = 0;
      found.forEach(function (f) {
        if (list.some(function (u) { return u.name === f.name && sameCurve(u.c, f.c); })) { return; }
        list.push({ id: 'u' + Date.now().toString(36) + (added++).toString(36), name: f.name, c: f.c });
      });
      store.set('user', list);
      setCat('mine');
      api.toast('ok', tx('imported', { n: added }));
    }
    function importCurves() {
      if (SF.host.inAE) {
        api.call('query', 'smartEase', { op: 'open' }).then(function (r) {
          if (r && r.ok) { takeText(r.data); } else if (r && r.code !== 'cancelled') { api.showErr(r); }
        });
        return;
      }
      var inp = el('input', { type: 'file', accept: '.json,.txt,.css,application/json,text/plain,text/css', style: 'display:none' });
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        if (inp.parentNode) { inp.parentNode.removeChild(inp); }
        if (!f) { return; }
        var rd = new FileReader();
        rd.onload = function () { takeText(String(rd.result || '')); };
        rd.readAsText(f);
      });
      document.body.appendChild(inp);
      inp.click();
    }
    function exportCurves() {
      var mine = userList();
      if (!mine.length) { api.toast('info', tx('nothing')); return; }
      var data = JSON.stringify({ type: 'saasflow-curves', version: 1, presets: mine.map(function (u) { return { name: u.name, curve: u.c }; }) }, null, 2);
      if (SF.host.inAE) {
        api.call('query', 'smartEase', { op: 'save', data: data, title: tx('exportF') }).then(function (r) {
          if (r && r.ok) { api.toast('ok', tx('exported', { n: mine.length, s: r.name || '' })); } else if (r && r.code !== 'cancelled') { api.showErr(r); }
        });
        return;
      }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = 'saasflow-curves.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) { a.parentNode.removeChild(a); } }, 500);
      api.toast('ok', tx('exported', { n: mine.length, s: a.download }));
    }

    // ---------------- the graph
    function colors() {
      var light = api.S.theme === 'light';
      return {
        light: light, grid: light ? 'rgba(91,33,182,.09)' : 'rgba(196,181,253,.08)', axis: light ? 'rgba(91,33,182,.3)' : 'rgba(196,181,253,.26)',
        arm: light ? 'rgba(91,33,182,.55)' : 'rgba(221,214,254,.6)', text: light ? 'rgba(27,16,48,.5)' : 'rgba(243,239,255,.45)',
        key: light ? '#5b21b6' : '#ddd6fe', zone: light ? 'rgba(219,39,119,.05)' : 'rgba(240,171,252,.05)', fill: light ? 'rgba(124,58,237,.14)' : 'rgba(139,92,246,.2)'
      };
    }
    function valueRange(c) {
      var lo = Math.min(-0.3, c[1] - 0.15, c[3] - 0.15), hi = Math.max(1.3, c[1] + 0.15, c[3] + 0.15);
      for (var i = 0; i <= 40; i++) { var y = bz(c[1], c[3], i / 40); lo = Math.min(lo, y - 0.1); hi = Math.max(hi, y + 0.1); }
      return [lo, hi];
    }
    function speedRange(c) {
      var pts = speedPts(c, 80), lo = 0, hi = 1.4;
      pts.forEach(function (q) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); });
      lo = Math.max(Math.min(lo, speedOut(c), speedIn(c)), -6); hi = Math.min(Math.max(hi, speedOut(c), speedIn(c)), 9);
      var pad = (hi - lo) * 0.1;
      return [lo - pad, hi + pad];
    }
    function geo() {
      var r = wrap.getBoundingClientRect();
      var g = { w: r.width, h: r.height, l: 18, rr: 18, t: 16, b: 18 };
      g.X = function (x) { return g.l + x * (g.w - g.l - g.rr); };
      g.Y = function (v) { return g.t + (g.rng[1] - v) / (g.rng[1] - g.rng[0]) * (g.h - g.t - g.b); };
      g.ux = function (px) { return (px - g.l) / (g.w - g.l - g.rr); };
      g.uy = function (py) { return g.rng[1] - (py - g.t) / (g.h - g.t - g.b) * (g.rng[1] - g.rng[0]); };
      return g;
    }
    // the two handles in canvas pixels for the current view
    function handlePts(c) {
      if (view === 'value') { return [[G.X(c[0]), G.Y(c[1])], [G.X(c[2]), G.Y(c[3])]]; }
      var s0 = clampN(speedOut(c), G.rng[0], G.rng[1]), s1 = clampN(speedIn(c), G.rng[0], G.rng[1]);
      return [[G.X(c[0]), G.Y(s0)], [G.X(c[2]), G.Y(s1)]];
    }
    function diamond(x, X0, Y0, r, fill) {
      x.beginPath(); x.moveTo(X0, Y0 - r); x.lineTo(X0 + r, Y0); x.lineTo(X0, Y0 + r); x.lineTo(X0 - r, Y0); x.closePath();
      x.fillStyle = fill; x.fill();
    }
    function draw() {
      G = geo();
      if (!G.w || !G.h) { return; }
      var c = cur(), K = colors(), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      G.rng = drag && frozen ? frozen : (view === 'speed' ? speedRange(c) : valueRange(c));
      var W2 = Math.round(G.w * dpr), H2 = Math.round(G.h * dpr);
      if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
      var x = cv.getContext('2d'), i;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, G.w, G.h);
      x.lineWidth = 1;
      // grid
      x.strokeStyle = K.grid;
      for (i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(G.X(i / 4), G.t - 6); x.lineTo(G.X(i / 4), G.h - G.b + 6); x.stroke(); }
      x.font = '600 9px "SF Inter", system-ui, sans-serif'; x.fillStyle = K.text; x.textBaseline = 'middle';
      var hp = handlePts(c), grad, k;
      if (view === 'value') {
        // overshoot zones above 1 and below 0
        x.fillStyle = K.zone;
        if (G.rng[1] > 1) { x.fillRect(G.X(0), G.Y(G.rng[1]), G.X(1) - G.X(0), G.Y(1) - G.Y(G.rng[1])); }
        if (G.rng[0] < 0) { x.fillRect(G.X(0), G.Y(0), G.X(1) - G.X(0), G.Y(G.rng[0]) - G.Y(0)); }
        for (i = 0; i <= 4; i++) { x.strokeStyle = (i === 0 || i === 4) ? K.axis : K.grid; x.beginPath(); x.moveTo(G.X(0), G.Y(i / 4)); x.lineTo(G.X(1), G.Y(i / 4)); x.stroke(); }
        x.strokeStyle = K.grid; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(G.X(0), G.Y(0)); x.lineTo(G.X(1), G.Y(1)); x.stroke(); x.setLineDash([]);
        x.strokeStyle = K.arm; x.lineWidth = 1.4;
        x.beginPath(); x.moveTo(G.X(0), G.Y(0)); x.lineTo(hp[0][0], hp[0][1]); x.stroke();
        x.beginPath(); x.moveTo(G.X(1), G.Y(1)); x.lineTo(hp[1][0], hp[1][1]); x.stroke();
        grad = x.createLinearGradient(G.X(0), 0, G.X(1), 0); grad.addColorStop(0, '#7c3aed'); grad.addColorStop(1, K.light ? '#a78bfa' : '#e9d5ff');
        x.strokeStyle = grad; x.lineWidth = 3; x.lineCap = 'round';
        x.beginPath(); x.moveTo(G.X(0), G.Y(0)); x.bezierCurveTo(hp[0][0], hp[0][1], hp[1][0], hp[1][1], G.X(1), G.Y(1)); x.stroke();
        diamond(x, G.X(0), G.Y(0), 5.5, K.key); diamond(x, G.X(1), G.Y(1), 5.5, K.key);
      } else {
        var pts = speedPts(c, 120), lo = G.rng[0], hi = G.rng[1], step = hi - lo > 8 ? 2 : 1;
        for (k = Math.ceil(lo / step) * step; k <= hi; k += step) {
          x.strokeStyle = k === 0 ? K.axis : K.grid;
          if (k === 1) { x.setLineDash([4, 4]); }
          x.beginPath(); x.moveTo(G.X(0), G.Y(k)); x.lineTo(G.X(1), G.Y(k)); x.stroke(); x.setLineDash([]);
          if (k === 1) { x.textAlign = 'right'; x.fillText(tx('avg'), G.X(1) - 2, G.Y(1) - 7); }
        }
        var yOf = function (v) { return G.Y(clampN(v, lo, hi)); };
        x.beginPath(); x.moveTo(G.X(pts[0][0]), G.Y(clampN(0, lo, hi)));
        pts.forEach(function (q) { x.lineTo(G.X(q[0]), yOf(q[1])); });
        x.lineTo(G.X(pts[pts.length - 1][0]), G.Y(clampN(0, lo, hi))); x.closePath();
        x.fillStyle = K.fill; x.fill();
        grad = x.createLinearGradient(G.X(0), 0, G.X(1), 0); grad.addColorStop(0, '#7c3aed'); grad.addColorStop(1, K.light ? '#a78bfa' : '#e9d5ff');
        x.strokeStyle = grad; x.lineWidth = 3; x.lineCap = 'round'; x.lineJoin = 'round';
        x.beginPath(); pts.forEach(function (q, j) { if (j) { x.lineTo(G.X(q[0]), yOf(q[1])); } else { x.moveTo(G.X(q[0]), yOf(q[1])); } }); x.stroke();
        x.strokeStyle = K.arm; x.lineWidth = 1.4;
        x.beginPath(); x.moveTo(G.X(0), hp[0][1]); x.lineTo(hp[0][0], hp[0][1]); x.stroke();
        x.beginPath(); x.moveTo(G.X(1), hp[1][1]); x.lineTo(hp[1][0], hp[1][1]); x.stroke();
        diamond(x, G.X(0), hp[0][1], 5.5, K.key); diamond(x, G.X(1), hp[1][1], 5.5, K.key);
      }
      hp.forEach(function (q, j) {
        var on = drag === j + 1 || (!drag && active === j + 1 && document.activeElement === wrap);
        if (on) { x.beginPath(); x.arc(q[0], q[1], 11, 0, Math.PI * 2); x.fillStyle = 'rgba(139,92,246,.28)'; x.fill(); }
        x.beginPath(); x.arc(q[0], q[1], 6.5, 0, Math.PI * 2);
        var hg = x.createLinearGradient(q[0] - 7, q[1] - 7, q[0] + 7, q[1] + 7); hg.addColorStop(0, '#6d28d9'); hg.addColorStop(1, '#c4b5fd');
        x.fillStyle = hg; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke();
      });
      // the value under the handle being dragged
      if (drag) {
        var q = hp[drag - 1], s;
        if (view === 'value') { s = (drag === 1 ? c[0] : c[2]).toFixed(2) + ', ' + (drag === 1 ? c[1] : c[3]).toFixed(2); }
        else { s = Math.round((drag === 1 ? c[0] : 1 - c[2]) * 100) + '% · ' + clampN(drag === 1 ? speedOut(c) : speedIn(c), -99, 99).toFixed(2) + '×'; }
        x.font = '700 10px "SF Inter", system-ui, sans-serif';
        var tw = x.measureText(s).width + 12, bx = clampN(q[0] - tw / 2, 4, G.w - tw - 4), by = q[1] < 34 ? q[1] + 16 : q[1] - 34;
        x.fillStyle = K.light ? 'rgba(255,255,255,.95)' : 'rgba(24,18,37,.92)';
        x.beginPath(); if (x.roundRect) { x.roundRect(bx, by, tw, 18, 6); } else { x.rect(bx, by, tw, 18); } x.fill();
        x.fillStyle = K.light ? '#3b0f8c' : '#f3efff'; x.textAlign = 'left'; x.textBaseline = 'middle';
        x.fillText(s, bx + 6, by + 9.5);
      }
    }
    function toUnits(e) { var r = cv.getBoundingClientRect(); return [G.ux(e.clientX - r.left), G.uy(e.clientY - r.top)]; }
    function nearest(e) {
      var r = cv.getBoundingClientRect(), hp = handlePts(cur()), px = e.clientX - r.left, py = e.clientY - r.top;
      var d1 = Math.hypot(px - hp[0][0], py - hp[0][1]), d2 = Math.hypot(px - hp[1][0], py - hp[1][1]);
      return { h: d1 <= d2 ? 1 : 2, d: Math.min(d1, d2) };
    }
    function dragTo(e) {
      var q = toUnits(e), c = cur(), sp, inf;
      if (view === 'value') {
        var nx = clampN(q[0], 0, 1), ny = clampN(q[1], Y_MIN, Y_MAX);
        if (e.shiftKey) { nx = Math.round(nx * 20) / 20; ny = Math.round(ny * 20) / 20; }
        if (drag === 1) { c[0] = nx; c[1] = ny; } else { c[2] = nx; c[3] = ny; }
      } else {
        sp = clampN(q[1], -20, 20);
        if (e.shiftKey) { sp = Math.round(sp * 4) / 4; }
        if (drag === 1) {
          inf = clampN(q[0], 0.01, 1); if (e.shiftKey) { inf = Math.max(Math.round(inf * 20) / 20, 0.05); }
          c[0] = inf; c[1] = clampN(sp * inf, Y_MIN, Y_MAX);
        } else {
          inf = clampN(1 - q[0], 0.01, 1); if (e.shiftKey) { inf = Math.max(Math.round(inf * 20) / 20, 0.05); }
          c[2] = 1 - inf; c[3] = clampN(1 - sp * inf, Y_MIN, Y_MAX);
        }
      }
      // Alt: the other handle mirrors this one
      if (e.altKey) { if (drag === 1) { c[2] = 1 - c[0]; c[3] = 1 - c[1]; } else { c[0] = 1 - c[2]; c[1] = 1 - c[3]; } }
      setCurve(c, false);
    }
    cv.addEventListener('pointerdown', function (e) {
      if (!G) { return; }
      drag = active = nearest(e).h;
      frozen = G.rng.slice();
      cv.classList.add('drag');
      try { cv.setPointerCapture(e.pointerId); } catch (eP) {}
      wrap.focus({ preventScroll: true });
      dragTo(e);
    });
    cv.addEventListener('pointermove', function (e) {
      if (drag) { dragTo(e); return; }
      if (G) { cv.classList.toggle('grab', nearest(e).d < 16); }
    });
    function endDrag() {
      if (!drag) { return; }
      drag = 0; frozen = null;
      cv.classList.remove('drag');
      setCurve(cur(), true);
    }
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    wrap.addEventListener('keydown', function (e) {
      var dx = e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0), dy = e.key === 'ArrowUp' ? 1 : (e.key === 'ArrowDown' ? -1 : 0);
      if (e.key === 'Tab' && !e.shiftKey && active === 1) { active = 2; e.preventDefault(); draw(); return; }
      if (!dx && !dy) { return; }
      e.preventDefault();
      var c = cur(), st = e.shiftKey ? 0.1 : 0.01, ix = active === 1 ? 0 : 2;
      if (view === 'value') { c[ix] = clampN(c[ix] + dx * st, 0, 1); c[ix + 1] = clampN(c[ix + 1] + dy * st, Y_MIN, Y_MAX); }
      else if (active === 1) { var s0 = speedOut(c) + dy * st * 5, i0 = clampN(c[0] + dx * st, 0.01, 1); c[0] = i0; c[1] = clampN(s0 * i0, Y_MIN, Y_MAX); }
      else { var s1 = speedIn(c) + dy * st * 5, i1 = clampN(1 - c[2] - dx * st, 0.01, 1); c[2] = 1 - i1; c[3] = clampN(1 - s1 * i1, Y_MIN, Y_MAX); }
      setCurve(c, true);
    });
    wrap.addEventListener('focus', draw);
    wrap.addEventListener('blur', draw);

    // ---------------- state
    function setView(v) {
      view = v; store.set('view', v);
      Array.prototype.forEach.call(viewSeg.children, function (b, k) { b.classList.toggle('on', (k === 0 ? 'value' : 'speed') === v); });
      draw();
    }
    function setCurve(c, save) {
      var q = api.p();
      q.x1 = r3(clampN(c[0], 0, 1)); q.y1 = r3(clampN(c[1], Y_MIN, Y_MAX)); q.x2 = r3(clampN(c[2], 0, 1)); q.y2 = r3(clampN(c[3], Y_MIN, Y_MAX));
      api.set('y2', q.y2, { noSave: !save });
      sync();
      liveKick();
    }
    function sync() {
      var c = cur();
      draw();
      numIn.forEach(function (inp, i) { if (document.activeElement !== inp) { inp.value = String(r3(c[i])); } });
      if (document.activeElement !== bezIn) { bezIn.value = bezText(c); }
      readout.innerHTML = '';
      var so = speedOut(c), si = speedIn(c), f = function (v) { return Math.abs(v) >= 99 ? '∞' : v.toFixed(2); };
      readout.appendChild(el('span', { html: api.esc(tx('leaving')) + ' <b>' + Math.round(c[0] * 100) + '%</b> · <b>' + f(so) + '×</b>' }));
      readout.appendChild(el('span', { html: api.esc(tx('arriving')) + ' <b>' + Math.round((1 - c[2]) * 100) + '%</b> · <b>' + f(si) + '×</b>' }));
      var over = c[1] < 0 || c[1] > 1 || c[3] < 0 || c[3] > 1;
      splitRow.classList.toggle('hidden', !over || PP);
      var on = api.p().split !== 'off';
      splitSw.className = 'switch' + (on ? ' on' : '');
      splitSw.setAttribute('aria-checked', on ? 'true' : 'false');
      markTiles();
    }
    // Live: the curve follows the edit onto the keys, one request at a time
    function payload() {
      var q = api.p(), c = cur(), o = { x1: c[0], y1: c[1], x2: c[2], y2: c[3], side: q.side || 'both', scope: q.scope || 'sel', split: q.split || 'auto' };
      if (q.hasOwnProperty('mb')) { o.mb = q.mb; o.mbAmount = q.mbAmount; }
      return o;
    }
    function liveKick() {
      if (!live.on || !alive()) { return; }
      if (live.busy) { live.dirty = true; return; }
      live.busy = true; live.dirty = false;
      api.call('apply', 'smartEase', payload()).then(function (r) {
        live.busy = false;
        if (r && r.ok) { if (!drag) { addRecent(cur()); } }
        else if (r && r.code !== 'noKeys' && r.code !== 'noComp' && Date.now() - live.errAt > 4000) { live.errAt = Date.now(); api.showErr(r); }
        if (live.dirty) { setTimeout(liveKick, 40); }
      });
    }
    function readKeys() {
      api.call('query', 'smartEase', { op: 'read' }).then(function (r) {
        if (!r || !r.ok) { api.showErr(r); return; }
        if (!r.found) { api.toast('warn', tx('readNone')); return; }
        if (r.hold) { api.toast('info', tx('readHold')); return; }
        setCurve(r.curve, true);
        api.toast('ok', tx('readOk', { prop: r.layer ? r.layer + ' › ' + r.prop : r.prop }));
      });
    }
    // the selection, read every moment while the editor is open
    var pollBusy = false, lastSel = '', seen = false;
    // true until the editor has been on the page and then left it (it is built before it is attached)
    function alive() { if (document.body.contains(root)) { seen = true; return true; } return !seen; }
    function poll(force) {
      if (!alive()) { clearInterval(timer); return; }
      if (pollBusy || (document.hidden && !force)) { return; }
      pollBusy = true;
      api.call('query', 'smartEase', { op: 'info' }).then(function (r) {
        pollBusy = false;
        var cls = 'cs-status', msg;
        if (!r || !r.ok || r.noComp) { msg = tx('noComp'); cls += ' warn'; }
        else if (api.p().scope === 'layers') { msg = tx('layersMode'); cls += (api.sel().length ? ' ok' : ' warn'); }
        else if (!r.keys) { msg = tx('noKeys'); cls += ' warn'; }
        else { msg = tx(r.props === 1 ? 'keysOne' : 'keysOn', { n: r.keys, p: r.props }); cls += ' ok'; }
        if (cls + msg !== lastSel) { lastSel = cls + msg; status.className = cls; status.lastChild.textContent = msg; }
      }, function () { pollBusy = false; });
    }
    var timer = setInterval(poll, 1200);
    setTimeout(function () { poll(true); }, 0);
    renderTiles();
    sync();
    requestAnimationFrame(draw);
    if (window.ResizeObserver) { new ResizeObserver(function () { draw(); }).observe(wrap); }
    return root;
  };

  // ------------------------------------------------------------------ outside After Effects: a selection to talk about
  SF.host.demoQ.smartEase = function (p, demo) {
    var n = demo.sel.length ? demo.sel[0].n : 'Card';
    var res = { ok: true, keys: 3, props: 1, found: false };
    if (p.op === 'read') { res.found = true; res.curve = [0.6, 0, 0.2, 1]; res.prop = 'Position'; res.layer = n; res.flat = false; res.hold = false; }
    return res;
  };
})();
