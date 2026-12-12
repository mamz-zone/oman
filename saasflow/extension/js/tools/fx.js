/* SaaSFlow panel - Looks catalogue, part 2 (2.0): glass & materials, gradients & colour, stylize, blur & focus,
 * warp, mirrors & optics; and the ready-palette picker the gradient tools share */
(function () {
  'use strict';
  var SF = window.SF, k = SF.tk;
  var num = function (v, d) { v = Number(v); return isFinite(v) ? v : d; };
  var stopsVis = function (n) { return function (p) { return num(p.stops, 3) >= n; }; };
  var animOn = function (p) { return p.animate && p.animate !== 'none'; };

  SF.tools.add({
    // ---------------------------------------------------------------- glass & materials
    liquidGlass: {
      sec: 'look.glass', need: 'layers', preview: 'ui',
      icon: '<path d="M12 3.5c3.6 4.2 6 7.6 6 10.6a6 6 0 0 1-12 0c0-3 2.4-6.4 6-10.6z"/><path d="M9.2 14.2a2.9 2.9 0 0 0 2.4 2.9" opacity=".6"/>',
      name: ['Liquid Glass', 'الزجاج السائل'],
      kw: ['liquid glass refraction lens frosted glassmorphism ios dispersion 3d', 'زجاج سائل انكسار عدسة ضبابي زجاجي تشتت ثلاثي الابعاد'],
      desc: ['The layer turns into real glass: whatever is behind it bends through a lens shaped like the layer, with frost, colour dispersion, tint, lit edges, a gloss sweep and liquid motion. Works on 3D layers seen through a camera.',
        'الطبقة تتحول إلى زجاج حقيقي: كل ما خلفها ينكسر عبر عدسة بشكل الطبقة، مع ضبابية وتشتت ألوان وتلوين وحواف مضيئة ولمعة متحركة وحركة سائلة. تعمل على طبقات 3D من خلال الكاميرا.'],
      c: {
        refraction: 'قوة الانكسار', lens: ['العدسة', ['محدّبة', 'مقعّرة']], lensSize: 'حجم العدسة', frost: 'الضبابية', dispersion: 'تشتت الألوان',
        tint: { ar: 'لون الزجاج', group: 'look' }, tintAmount: { ar: 'قوة اللون', group: 'look' }, show: 'ظهور الطبقة عبر الزجاج', brightness: { ar: 'الإضاءة', group: 'look' },
        edgeLight: { ar: 'إضاءة الحواف', group: 'look' }, edgeWidth: { ar: 'سماكة الحواف', group: 'look' }, backRim: { ar: 'الحافة الخلفية', group: 'look' },
        lightAngle: { ar: 'زاوية الضوء', group: 'look' }, edgeColor: { ar: 'لون الضوء', group: 'look' }, edgeSoft: { ar: 'نعومة الحواف', group: 'look' },
        gloss: { ar: 'اللمعة', group: 'look' }, glossWidth: { ar: 'عرض اللمعة', group: 'look' }, glossPos: { ar: 'موضع اللمعة', group: 'look' },
        glossSweep: { ar: 'سرعة مرور اللمعة', group: 'anim' },
        liquid: { ar: 'الحركة السائلة', group: 'anim' }, liquidSize: { ar: 'حجم التموج', group: 'anim', vis: function (p) { return num(p.liquid, 0) > 0; } },
        liquidSpeed: { ar: 'سرعة التموج', group: 'anim', vis: function (p) { return num(p.liquid, 0) > 0; } }
      }
    },
    chrome: {
      sec: 'look.glass', need: 'layers', preview: 'text',
      icon: '<path d="M4 18L9 6h6l5 12z"/><path d="M6.5 12.5h11" opacity=".55"/><path d="M10.5 6l-2 12" opacity=".35"/>',
      name: ['Chrome & Metals', 'الكروم والمعادن'],
      kw: ['chrome metal gold silver copper rose gold shiny metallic bevel', 'كروم معدن ذهب فضة نحاس روز جولد لامع'],
      desc: ['Polished metal on text and logos: chrome, gold, rose gold, silver, copper or your own two colours, with a bevel, a moving shine and contrast.', 'معدن مصقول على النصوص والشعارات: كروم أو ذهب أو روز جولد أو فضة أو نحاس أو لونين من اختيارك، مع حواف بارزة ولمعة متحركة وتباين.'],
      c: {
        metal: { ar: 'المعدن', ui: 'chips', items: ['كروم', 'ذهب', 'روز جولد', 'فضة', 'نحاس', 'مخصص'] },
        colorA: { ar: 'اللون الفاتح', vis: function (p) { return p.metal === 'custom'; } }, colorB: { ar: 'اللون الداكن', vis: function (p) { return p.metal === 'custom'; } },
        horizon: 'خط الأفق', bands: 'حجم الانعكاسات', bevel: 'البروز', lightAngle: 'زاوية الضوء', bevelLight: 'إضاءة البروز',
        shine: { ar: 'اللمعة', group: 'look' }, shineWidth: { ar: 'عرض اللمعة', group: 'look' }, shineSpeed: { ar: 'سرعة اللمعة', group: 'anim' }, contrast: { ar: 'التباين', group: 'look' }
      }
    },

    // ---------------------------------------------------------------- gradients & colour
    proGradient: {
      sec: 'look.color', need: 'layers', preview: 'text', widget: 'palette',
      icon: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 5v14M11 5v14M15 5v14" opacity=".35"/><circle cx="7" cy="12" r="1.3"/><circle cx="17" cy="12" r="1.3"/>',
      name: ['Pro Gradient', 'التدرج الاحترافي'],
      kw: ['gradient pro color stops linear radial mesh four corner animated flow hue grain radiance palette', 'تدرج احترافي الوان خطي دائري زوايا متحرك تدفق حبيبات اشعاع لوحة الوان'],
      desc: ['Up to five colour stops in four shapes (linear, radial, reflected, four corners), with movement: rotate, flowing colours, breathe or wander. Add hue cycling, film grain and a soft radiance. It stays on the layer, 3D included.',
        'حتى ٥ ألوان بأربعة أشكال (خطي، دائري، معكوس، أربع زوايا) مع حركة: دوران، تدفق الألوان، تنفّس أو تجوّل حر. أضف دوران اللون والحبيبات والإشعاع الناعم. يبقى على الطبقة حتى في 3D.'],
      c: {
        shape: { ar: 'الشكل', ui: 'chips', items: ['خطي', 'دائري', 'معكوس', 'أربع زوايا'] },
        stops: { ar: 'عدد الألوان', ui: 'chips', items: ['٢', '٣', '٤', '٥'] },
        color1: 'اللون ١', color2: 'اللون ٢', color3: { ar: 'اللون ٣', vis: stopsVis(3) }, color4: { ar: 'اللون ٤', vis: stopsVis(4) }, color5: { ar: 'اللون ٥', vis: stopsVis(5) },
        angle: { ar: 'الزاوية', vis: function (p) { return p.shape !== 'radial'; } }, scale: 'الحجم', centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا',
        animate: { ar: 'الحركة', ui: 'chips', items: ['بدون', 'دوران', 'تدفق الألوان', 'تنفّس', 'تجوّل'], group: 'anim' },
        speed: { ar: 'السرعة', group: 'anim', vis: animOn },
        hue: { ar: 'إزاحة اللون', group: 'look' }, hueSpeed: { ar: 'دوران اللون المستمر', group: 'anim' }, saturation: { ar: 'التشبع', group: 'look' },
        grain: { ar: 'الحبيبات', group: 'look' }, radiance: { ar: 'الإشعاع', group: 'look' },
        radianceSize: { ar: 'حجم الإشعاع', group: 'look', vis: function (p) { return num(p.radiance, 0) > 0; } }, mix: { ar: 'قوة التدرج', group: 'look' }
      }
    },
    gradientMap: {
      sec: 'look.color', need: 'layers', preview: 'ui', widget: 'palette',
      icon: '<rect x="3" y="4" width="18" height="6" rx="2"/><path d="M5 14h14M5 18h14" opacity=".45"/><path d="M8 10v4M12 10v8M16 10v4" opacity=".7"/>',
      name: ['Gradient Map', 'خريطة التدرج'],
      kw: ['gradient map duotone tritone color mapping tones palette', 'خريطة تدرج دوتون الوان درجات لوحة'],
      desc: ['Repaints the layer’s darks, mids and lights with 2 to 5 colours: duotones, neon looks, brand colours. On one-colour text and shapes (Auto) the colours run across the layer at the angle you set. The palette can shift and cycle.',
        'يعيد تلوين الظلال والدرجات المتوسطة والإضاءات بـ ٢ إلى ٥ ألوان: دوتون ونيون وألوان الهوية. على النصوص والأشكال ذات اللون الواحد (تلقائي) تمتد الألوان عبر الطبقة بالزاوية التي تختارها. يمكن إزاحة الألوان وتدويرها.'],
      c: {
        stops: { ar: 'عدد الألوان', ui: 'chips', items: ['٢', '٣', '٤', '٥'] },
        color1: 'لون الظلال', color2: 'اللون ٢', color3: { ar: 'اللون ٣', vis: stopsVis(3) }, color4: { ar: 'اللون ٤', vis: stopsVis(4) }, color5: { ar: 'اللون ٥', vis: stopsVis(5) },
        mapBy: { ar: 'التلوين حسب', ui: 'chips', items: ['تلقائي', 'السطوع', 'عبر الطبقة'] },
        angle: { ar: 'اتجاه التدرج', vis: function (p) { return p.mapBy !== 'tone'; } },
        reverse: 'عكس الألوان', shift: 'إزاحة الألوان', cycle: { ar: 'سرعة الدوران', group: 'anim' },
        contrast: { ar: 'التباين', group: 'look' }, brightness: { ar: 'السطوع', group: 'look' }, mix: { ar: 'قوة التأثير', group: 'look' }
      }
    },
    colorGrade: {
      sec: 'look.color', need: 'none', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17" opacity=".3"/><circle cx="15" cy="9" r="2.2" fill="currentColor" stroke="none" opacity=".45"/>',
      name: ['Color Grade', 'تلوين سينمائي'],
      kw: ['color grade grading look lut cinematic teal orange film vintage noir pastel cyberpunk temperature', 'تلوين سينمائي درجات لوك فيلم تيل اورنج قديم ابيض واسود باستيل حرارة'],
      desc: ['Cinematic looks on an adjustment layer: teal & orange, warm film, cool night, vintage, bleach bypass, noir, pastel, cyberpunk or your own split toning, with exposure, contrast, saturation, temperature, tint and fade.',
        'لوكات سينمائية على طبقة تعديل: تيل وأورنج، فيلم دافئ، ليل بارد، قديم، بليتش، أبيض وأسود، باستيل، سايبربنك أو تلوين خاص فيك، مع التعريض والتباين والتشبع والحرارة والصبغة والبهتان.'],
      c: {
        look: ['اللوك', ['طبيعي', 'تيل وأورنج', 'فيلم دافئ', 'ليل بارد', 'قديم', 'بليتش', 'أبيض وأسود', 'باستيل', 'سايبربنك', 'مخصص']],
        strength: 'قوة اللوك', exposure: 'التعريض', contrast: 'التباين', saturation: 'التشبع', temperature: 'الحرارة', tint: 'الصبغة (أخضر/وردي)', fade: 'البهتان',
        shadowTone: { ar: 'لون الظلال', vis: function (p) { return p.look === 'custom'; } }, highlightTone: { ar: 'لون الإضاءات', vis: function (p) { return p.look === 'custom'; } },
        toning: { ar: 'قوة التلوين', group: 'look', vis: function (p) { return p.look === 'custom'; } }
      }
    },
    hueCycle: {
      sec: 'look.color', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 8 8" stroke-width="3" opacity=".5"/><path d="M17.5 4.5l2.5.6-.6 2.5"/>',
      name: ['Hue Cycle', 'دوران الألوان'],
      kw: ['hue cycle rainbow color shift loop swing steps', 'دوران الالوان قوس قزح تغيير لون'],
      desc: ['Colours travel round the colour wheel: continuously, swinging back and forth, or in steps. White, grey or black text has no hue to turn, so it is first tinted with the base colour (Auto).',
        'الألوان تدور على عجلة الألوان: بشكل مستمر، أو تتأرجح ذهابًا وإيابًا، أو على خطوات. النص الأبيض أو الرمادي أو الأسود ليس له لون يدور، فيُلوَّن أولًا باللون الأساسي (تلقائي).'],
      c: {
        mode: { ar: 'النوع', ui: 'chips', items: ['مستمر', 'تأرجح', 'خطوات'] }, speed: 'السرعة',
        range: { ar: 'مدى التأرجح', vis: function (p) { return p.mode === 'swing'; } }, steps: { ar: 'عدد الخطوات', vis: function (p) { return p.mode === 'steps'; } },
        colorize: { ar: 'تلوين الطبقة', ui: 'chips', items: ['تلقائي', 'تشغيل', 'إيقاف'], group: 'look' },
        base: { ar: 'اللون الأساسي', group: 'look', vis: function (p) { return p.colorize !== 'off'; } },
        offset: { ar: 'إزاحة اللون', group: 'look' }, saturation: { ar: 'التشبع', group: 'look' }, lightness: { ar: 'الإضاءة', group: 'look' }, start: 'وقت البداية'
      }
    },
    colorPop: {
      sec: 'look.color', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="8.5" opacity=".35"/><circle cx="12" cy="12" r="3.6" fill="currentColor" stroke="none"/>',
      name: ['Color Pop', 'إبراز لون واحد'],
      kw: ['color pop leave color selective color desaturate isolate', 'ابراز لون واحد ابقاء لون الغاء الالوان'],
      desc: ['Keeps one colour and turns the rest grey. It can drain in or bloom back over time.', 'يبقي لونًا واحدًا ويحوّل الباقي إلى رمادي، ويمكن أن يحدث تدريجيًا أو يعود تدريجيًا.'],
      c: {
        keep: 'اللون المُبقى', tolerance: 'التسامح', softness: 'نعومة الحواف', amount: 'إزالة الألوان', match: ['المطابقة', ['حسب اللون', 'حسب RGB']],
        animate: { ar: 'التحريك', items: ['بدون', 'تدريجي', 'عودة الألوان'], group: 'timing' },
        duration: { ar: 'المدة', group: 'timing', vis: animOn }, start: { ar: 'وقت البداية', group: 'timing', vis: animOn }
      }
    },

    // ---------------------------------------------------------------- stylize
    filmGrain: {
      sec: 'look.stylize', need: 'none', preview: 'ui',
      icon: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><circle cx="8" cy="9" r=".9"/><circle cx="13" cy="8" r=".9"/><circle cx="16.5" cy="12" r=".9"/><circle cx="10" cy="14" r=".9"/><circle cx="7" cy="16.5" r=".9"/><circle cx="14" cy="16" r=".9"/>',
      name: ['Film Grain', 'حبيبات الفيلم'],
      kw: ['film grain noise texture analog cinematic', 'حبيبات فيلم نويز ملمس سينمائي'],
      desc: ['Living film grain over the frame: amount, size, softness, colour and how fast it boils.', 'حبيبات فيلم حية فوق الكادر: الكمية والحجم والنعومة واللون وسرعة تغيّرها.'],
      c: { amount: 'الكمية', size: 'حجم الحبيبات', softness: 'النعومة', color: 'حبيبات ملونة', rate: 'سرعة التغيّر', mode: ['الدمج', ['تراكب', 'إضاءة ناعمة', 'تفتيح', 'تعتيم']] }
    },
    posterize: {
      sec: 'look.stylize', need: 'layers', preview: 'ui',
      icon: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.5h16" opacity=".4"/><path d="M4 9.5h5.5V4M14.5 20v-5.5H20" fill="currentColor" stroke="none" opacity=".35"/>',
      name: ['Posterize', 'البوستر والتقطيع'],
      kw: ['posterize poster cel cartoon levels stop motion stutter low fps', 'بوستر كرتون مستويات ستوب موشن تقطيع'],
      desc: ['Fewer, flatter colours for a poster or cel look, with an optional stop-motion stutter.', 'ألوان أقل ومسطحة لشكل البوستر أو الكرتون، مع تقطيع الحركة مثل الستوب موشن.'],
      c: { levels: 'عدد المستويات', saturation: 'التشبع', contrast: 'التباين', rate: { ar: 'تقطيع الحركة (إطار/ث)', group: 'anim', hint: ['0 keeps the full frame rate.', '٠ يبقي الحركة بكامل سرعتها.'] } }
    },
    vhs: {
      sec: 'look.stylize', need: 'none', preview: 'ui',
      icon: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="15.5" cy="12" r="2"/><path d="M10.5 12h3" opacity=".6"/>',
      name: ['VHS', 'شريط VHS'],
      kw: ['vhs tape retro 80s 90s analog glitch scanlines wobble bleed', 'في اتش اس شريط قديم ريترو تشويش خطوط'],
      desc: ['An old tape look over the frame: wobble, colour bleed, noise, tracking glitches, scanlines and washed-out colour.', 'شكل الشريط القديم فوق الكادر: اهتزاز الصورة، نزيف الألوان، تشويش، أعطال التتبع، خطوط المسح، وألوان باهتة.'],
      c: {
        amount: 'القوة', wobble: 'اهتزاز الصورة', bleed: 'نزيف الألوان', noise: 'التشويش', glitch: 'أعطال التتبع', scanlines: 'خطوط المسح', lineSize: 'سماكة الخطوط',
        saturation: { ar: 'التشبع', group: 'look' }, washed: { ar: 'البهتان', group: 'look' }
      }
    },
    crt: {
      sec: 'look.stylize', need: 'none', preview: 'ui',
      icon: '<path d="M4.5 6.5c5-1.3 10-1.3 15 0 .8 3.7.8 7.3 0 11-5 1.3-10 1.3-15 0-.8-3.7-.8-7.3 0-11z"/><path d="M6 10h12M6 13h12" opacity=".4"/><path d="M9 21h6" opacity=".6"/>',
      name: ['CRT Screen', 'شاشة CRT قديمة'],
      kw: ['crt screen monitor tv retro scanlines curvature phosphor flicker', 'شاشة قديمة تلفزيون خطوط انحناء وميض'],
      desc: ['An old tube screen: curved glass, phosphor glow, colour bleed, flicker, noise and scanlines.', 'شاشة تلفزيون قديمة: زجاج منحني، توهج فسفوري، نزيف ألوان، وميض، تشويش وخطوط مسح.'],
      c: { amount: 'القوة', curvature: 'الانحناء', scanlines: 'خطوط المسح', lineSize: 'سماكة الخطوط', glow: 'التوهج الفسفوري', bleed: 'نزيف الألوان', flicker: 'الوميض', noise: 'التشويش' }
    },

    // ---------------------------------------------------------------- blur & focus
    tiltShift: {
      sec: 'look.blur', need: 'none', preview: 'ui',
      icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 14h18"/><path d="M5 6.5h14M5 17.5h14" opacity=".3"/>',
      name: ['Tilt-Shift', 'تأثير المجسم المصغر'],
      kw: ['tilt shift miniature focus band blur depth', 'تلت شفت مجسم مصغر تركيز شريط بلور'],
      desc: ['A sharp band across the frame with everything above and below it thrown out of focus, like a miniature model. The band can tilt and drift.', 'شريط واضح عبر الكادر وكل ما فوقه وتحته مموّه، مثل المجسمات المصغرة. يمكن إمالة الشريط وتحريكه.'],
      c: { focus: 'موضع التركيز', band: 'عرض منطقة الوضوح', softness: 'نعومة الانتقال', blur: 'قوة البلور', angle: 'الميلان', drift: { ar: 'حركة التركيز', group: 'anim' }, driftTime: { ar: 'مدة الحركة', group: 'anim', vis: function (p) { return num(p.drift, 0) > 0; } } }
    },
    motionStreak: {
      sec: 'look.blur', need: 'layers', preview: 'ui',
      icon: '<rect x="12" y="7" width="8" height="10" rx="2"/><path d="M3 9h7M5 12h5M3 15h7" opacity=".55"/>',
      name: ['Motion Streak', 'خطوط السرعة'],
      kw: ['motion streak directional blur speed smear velocity', 'خطوط السرعة بلور اتجاهي سرعة'],
      desc: ['A directional blur that follows the layer’s own motion: the faster it moves, the longer the streak. Or set a fixed angle and length. Works on 3D layers.', 'بلور اتجاهي يتبع حركة الطبقة نفسها: كلما زادت السرعة طال الأثر. أو حدد زاوية وطولًا ثابتين. يعمل على طبقات 3D.'],
      c: {
        mode: ['الاتجاه من', ['حركة الطبقة', 'زاوية ثابتة']],
        shutter: { ar: 'طول الأثر', vis: function (p) { return p.mode !== 'fixed'; } }, maxLength: { ar: 'أقصى طول', vis: function (p) { return p.mode !== 'fixed'; } },
        angle: { ar: 'الزاوية', vis: function (p) { return p.mode === 'fixed'; } }, length: { ar: 'الطول', vis: function (p) { return p.mode === 'fixed'; } }
      }
    },
    zoomBurst: {
      sec: 'look.blur', need: 'none', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" opacity=".6"/>',
      name: ['Zoom Burst', 'انفجار الزووم'],
      kw: ['zoom burst radial blur spin transition punch', 'زووم بلور دائري انتقال لف'],
      desc: ['A zoom or spin blur that bursts over the frame from the playhead, with an optional flash: a quick punch-in transition.', 'بلور زووم أو لف ينفجر على الكادر من مؤشر الوقت، مع فلاش اختياري: انتقال سريع وقوي.'],
      c: {
        type: { ar: 'النوع', ui: 'chips', items: ['زووم', 'لف'] }, amount: 'القوة', centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا',
        animate: { ar: 'الحركة', items: ['انفجار', 'تصاعد', 'تهدئة', 'ثابت'], group: 'timing' }, flash: { ar: 'الفلاش', group: 'look' }, duration: { ar: 'المدة', group: 'timing' }
      }
    },
    focusPull: {
      sec: 'look.blur', need: 'layers', preview: 'text',
      icon: '<circle cx="12" cy="12" r="8.5" opacity=".35"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
      name: ['Focus Pull', 'سحب التركيز'],
      kw: ['focus pull rack focus defocus blur in out bokeh lens', 'سحب التركيز فوكس بلور عدسة بوكيه'],
      desc: ['The layer drifts into or out of focus like a real lens, with a soft bloom while it is blurred.', 'الطبقة تدخل في التركيز أو تخرج منه مثل العدسة الحقيقية، مع توهج ناعم أثناء البلور.'],
      c: {
        mode: ['التركيز', ['يدخل في التركيز', 'يخرج من التركيز', 'يدخل ثم يخرج', 'تنفّس']], blur: 'أقصى بلور', bloom: { ar: 'توهج العدسة', group: 'look' },
        duration: { ar: 'المدة', group: 'timing' }, easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR, group: 'timing' }, start: { ar: 'وقت البداية', group: 'timing' }
      }
    },

    // ---------------------------------------------------------------- warp
    ripple: {
      sec: 'look.warp', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="5.5" opacity=".65"/><circle cx="12" cy="12" r="9" opacity=".35"/>',
      name: ['Ripple', 'تموجات الماء'],
      kw: ['ripple water waves rings drop distort', 'تموجات ماء موج دوائر قطرة'],
      desc: ['Rings of water spreading over the layer from a point you choose. They can grow out from nothing.', 'دوائر ماء تنتشر على الطبقة من نقطة تختارها، ويمكن أن تكبر تدريجيًا.'],
      c: {
        centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا', radius: 'نصف القطر', waveWidth: 'عرض الموجة', waveHeight: 'ارتفاع الموجة',
        speed: { ar: 'سرعة الموج', group: 'anim' }, grow: { ar: 'مدة الانتشار', group: 'timing' }, start: { ar: 'وقت البداية', group: 'timing' }
      }
    },
    waveWarp: {
      sec: 'look.warp', need: 'layers', preview: 'text',
      icon: '<path d="M3 9c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 3.5-1.6 5 0"/><path d="M3 15c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 3.5-1.6 5 0" opacity=".5"/>',
      name: ['Waves & Flag', 'الأمواج والراية'],
      kw: ['wave warp flag banner wavy cloth water flutter', 'امواج راية علم قماش تموج رفرفة'],
      desc: ['A rolling wave through the layer for flags, banners and water, with a fluttering turbulence on top.', 'موجة متحركة داخل الطبقة للرايات واللافتات والماء، مع رفرفة عشوائية فوقها.'],
      c: {
        type: ['نوع الموجة', ['ناعمة', 'عشوائية ناعمة', 'مربعة', 'مثلثة', 'منشارية']], height: 'الارتفاع', width: 'العرض', direction: 'الاتجاه',
        speed: { ar: 'السرعة', group: 'anim' }, flutter: { ar: 'الرفرفة', group: 'anim' }, flutterSize: { ar: 'حجم الرفرفة', group: 'anim', vis: function (p) { return num(p.flutter, 0) > 0; } }
      }
    },
    bulge: {
      sec: 'look.warp', need: 'layers', preview: 'ui',
      icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5" opacity=".4"/><circle cx="12" cy="12" r="5.5"/><path d="M9.2 10.5a3 3 0 0 1 2.3-2" opacity=".7"/>',
      name: ['Bulge & Magnify', 'التضخيم والعدسة المكبرة'],
      kw: ['bulge magnify lens magnifier pinch swell follow', 'تضخيم عدسة مكبرة انتفاخ تقعر'],
      desc: ['A lens that swells (or pinches) part of the layer. It can pulse, or follow another layer like a magnifying glass, 3D included.', 'عدسة تضخّم جزءًا من الطبقة (أو تقعّره)، ويمكن أن تنبض أو تتبع طبقة أخرى مثل العدسة المكبرة، حتى في 3D.'],
      c: {
        centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا', radius: 'نصف القطر', strength: 'القوة (سالب = تقعّر)',
        pulse: { ar: 'النبض', group: 'anim' }, pulseSpeed: { ar: 'سرعة النبض', group: 'anim', vis: function (p) { return num(p.pulse, 0) > 0; } },
        follow: { ar: 'تتبع طبقة', hint: ['The lens sits wherever this layer shows in the comp.', 'العدسة تكون حيث تظهر هذه الطبقة في الكادر.'] }
      }
    },
    twirl: {
      sec: 'look.warp', need: 'layers', preview: 'ui',
      icon: '<path d="M12 12c0-1.7 1.6-2.6 3-2 2 .8 2.3 3.6.8 5.3-2 2.3-5.8 2.1-7.6-.4-2.3-3.1-1-7.8 2.6-9.3 4.3-1.8 9.2.8 10.2 5.3"/>',
      name: ['Twirl', 'الدوامة'],
      kw: ['twirl swirl spin twist vortex whirlpool transition', 'دوامة لف دوران التواء'],
      desc: ['A whirlpool in the layer. It can hold still, keep spinning, or twist the layer into place and back out.', 'دوامة داخل الطبقة، تبقى ثابتة أو تدور باستمرار أو تلف الطبقة لتظهر في مكانها ثم تختفي.'],
      c: {
        mode: { ar: 'النوع', ui: 'chips', items: ['ثابت', 'دوران', 'دخول', 'خروج'] }, angle: 'الزاوية', radius: 'نصف القطر', centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا',
        speed: { ar: 'سرعة الدوران', group: 'anim', vis: function (p) { return p.mode === 'spin'; } },
        duration: { ar: 'المدة', group: 'timing', vis: function (p) { return p.mode === 'in' || p.mode === 'out'; } },
        easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR, group: 'timing', vis: function (p) { return p.mode === 'in' || p.mode === 'out'; } }, start: { ar: 'وقت البداية', group: 'timing' }
      }
    },
    heatHaze: {
      sec: 'look.warp', need: 'layers', preview: 'ui',
      icon: '<path d="M8 20c-1.8-2.3 1.8-3.7 0-6s1.8-3.7 0-6 1.8-3.7 0-5M13 20c-1.8-2.3 1.8-3.7 0-6s1.8-3.7 0-6 1.8-3.7 0-5M18 20c-1.8-2.3 1.8-3.7 0-6s1.8-3.7 0-6" opacity=".8"/>',
      name: ['Heat Haze', 'سراب الحرارة'],
      kw: ['heat haze shimmer mirage hot air distortion desert fire', 'سراب حرارة تموج هواء صحراء نار'],
      desc: ['Shimmering, rising hot air over the layer, like a road in summer or the air over a fire.', 'هواء ساخن يتموج ويرتفع فوق الطبقة، مثل الشارع في الصيف أو الهواء فوق النار.'],
      c: { amount: 'القوة', size: 'الحجم', speed: { ar: 'السرعة', group: 'anim' }, rise: { ar: 'الارتفاع للأعلى', group: 'anim' }, detail: 'التفاصيل', blur: 'نعومة التموج' }
    },

    // ---------------------------------------------------------------- mirrors & optics
    kaleido: {
      sec: 'look.optics', need: 'layers', preview: 'ui',
      icon: '<path d="M12 3l2.6 5.4L20.5 9l-4.2 4.1 1 5.9L12 16.2 6.7 19l1-5.9L3.5 9l5.9-.6z"/><path d="M12 3v13.2M3.5 9l12.8 4.1M20.5 9L7.7 13.1" opacity=".35"/>',
      name: ['Kaleidoscope', 'المشكال (كاليدوسكوب)'],
      kw: ['kaleidoscope mirror pattern symmetry mandala psychedelic', 'مشكال كاليدوسكوب مرايا نقوش تناظر ماندالا'],
      desc: ['Mirrored wedges that turn and drift into ever-changing patterns.', 'أجزاء معكوسة تدور وتتحرك لتصنع نقوشًا متغيرة باستمرار.'],
      c: { size: 'الحجم', rotation: 'الدوران', spin: { ar: 'سرعة الدوران', group: 'anim' }, centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا', drift: { ar: 'حركة المركز', group: 'anim' }, floating: 'مركز عائم' }
    },
    mirror: {
      sec: 'look.optics', need: 'layers', preview: 'ui',
      icon: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M10 7L4 12l6 5z"/><path d="M14 7l6 5-6 5z" opacity=".45"/>',
      name: ['Mirror', 'المرآة'],
      kw: ['mirror symmetry reflect half quad flip', 'مرآة تناظر عكس نصف ارباع'],
      desc: ['One half of the layer reflected onto the other, top onto bottom, into four quarters, or along any angle.', 'نصف الطبقة ينعكس على النصف الآخر، أو الأعلى على الأسفل، أو أربعة أرباع، أو بأي زاوية.'],
      c: {
        mode: { ar: 'المرآة', ui: 'chips', items: ['جانبين', 'أعلى وأسفل', 'أربعة أرباع', 'زاوية مخصصة'] }, flip: 'اعكس الجهة',
        angle: { ar: 'الزاوية', vis: function (p) { return p.mode === 'angle'; } }, centerX: 'المركز أفقيًا', centerY: 'المركز عموديًا'
      }
    },
    fisheye: {
      sec: 'look.optics', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="8.5"/><path d="M5 9.5c4.5-2.2 9.5-2.2 14 0M5 14.5c4.5 2.2 9.5 2.2 14 0M9.5 3.8c-2.2 5.5-2.2 10.9 0 16.4M14.5 3.8c2.2 5.5 2.2 10.9 0 16.4" opacity=".5"/>',
      name: ['Fisheye', 'عدسة عين السمكة'],
      kw: ['fisheye lens barrel distortion pinch wide action cam', 'عين السمكة عدسة تشويه واسعة'],
      desc: ['A wide fisheye bulge over the layer, or the opposite pinch, with an optional pulse.', 'انتفاخ عدسة عين السمكة على الطبقة أو التقعّر العكسي، مع نبض اختياري.'],
      c: { mode: { ar: 'العدسة', ui: 'chips', items: ['عين السمكة', 'تقعّر'] }, amount: 'القوة', pulse: { ar: 'النبض', group: 'anim' }, pulseSpeed: { ar: 'سرعة النبض', group: 'anim', vis: function (p) { return num(p.pulse, 0) > 0; } } }
    },
    polarWarp: {
      sec: 'look.optics', need: 'layers', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 12V3.5M12 12l6 6M12 12l-7.5 3.5" opacity=".55"/><circle cx="12" cy="12" r="3.5" opacity=".7"/>',
      name: ['Polar Warp', 'اللف الدائري'],
      kw: ['polar coordinates warp circle wrap tunnel planet', 'احداثيات قطبية لف دائري كوكب نفق'],
      desc: ['Wraps the layer into a circle (tiny planets, tunnels) or unwraps a circle into a strip. It can animate in and out.', 'يلف الطبقة في دائرة (كواكب صغيرة وأنفاق) أو يفتح الدائرة إلى شريط، ويمكن تحريكه دخولًا وخروجًا.'],
      c: {
        type: ['النوع', ['لف في دائرة', 'فتح الدائرة']], amount: 'القوة',
        animate: { ar: 'التحريك', items: ['بدون', 'يلتف للداخل', 'ينفتح للخارج'], group: 'timing' }, duration: { ar: 'المدة', group: 'timing', vis: animOn },
        easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR, group: 'timing', vis: animOn }, start: { ar: 'وقت البداية', group: 'timing', vis: animOn }
      }
    }
  });

  // the 1.x tools next to their 2.0 big brothers
  var M = SF.tools.meta;
  if (M.glass) { M.glass.name = ['Frosted Card', 'البطاقة الزجاجية']; }
  if (M.gradient) { M.gradient.name = ['Quick Gradient', 'تدرج سريع']; }

  // ------------------------------------------------------------------ ready palettes (Pro Gradient, Gradient Map)
  var PALETTES = [
    ['brand', 'SaaSFlow', 'ساس فلو', ['#4c1d95', '#7c3aed', '#c084fc', '#f5d0fe']],
    ['aurora', 'Aurora', 'شفق', ['#22d3ee', '#a78bfa', '#f472b6']],
    ['sunset', 'Sunset', 'غروب', ['#f97316', '#ec4899', '#7c3aed']],
    ['ocean', 'Ocean', 'محيط', ['#67e8f9', '#0ea5e9', '#2563eb', '#1e1b4b']],
    ['neon', 'Neon', 'نيون', ['#f0abfc', '#22d3ee', '#a3e635']],
    ['fire', 'Fire', 'نار', ['#fde047', '#f97316', '#dc2626', '#450a0a']],
    ['ice', 'Ice', 'جليد', ['#ffffff', '#bae6fd', '#38bdf8', '#1e3a8a']],
    ['candy', 'Candy', 'حلوى', ['#fbcfe8', '#f9a8d4', '#c4b5fd', '#a5f3fc']],
    ['forest', 'Forest', 'غابة', ['#d9f99d', '#4ade80', '#15803d', '#052e16']],
    ['royal', 'Royal', 'ملكي', ['#fde68a', '#d97706', '#6d28d9', '#1e1b4b']],
    ['peach', 'Peach', 'خوخي', ['#fff7ed', '#fdba74', '#fb7185']],
    ['cyber', 'Cyber', 'سايبر', ['#0f0024', '#7c3aed', '#ec4899', '#facc15', '#ffffff']],
    ['mono', 'Mono', 'أحادي', ['#f8fafc', '#64748b', '#0f172a']]
  ];
  var PX = {
    title: ['Ready palettes', 'ألوان جاهزة'], shuffle: ['Shuffle', 'عشوائي'], reverse: ['Reverse', 'اعكس'],
    shuffleHint: ['A random palette in harmony', 'ألوان عشوائية متناسقة'], reverseHint: ['Swap the order of the colours', 'اعكس ترتيب الألوان']
  };
  function lum(h) { var c = parseInt(h.slice(1), 16); return 0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255); }
  function hsl(hh, s, l) {
    hh = ((hh % 360) + 360) % 360; s /= 100; l /= 100;
    var a = s * Math.min(l, 1 - l), f = function (n) { var kk = (n + hh / 30) % 12; var v = l - a * Math.max(-1, Math.min(kk - 3, 9 - kk, 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); };
    return '#' + f(0) + f(8) + f(4);
  }
  // a harmonious palette: analogous, complementary or triadic hues over a light-to-dark ramp
  function harmony(n) {
    var h = Math.random() * 360, kind = Math.floor(Math.random() * 3), out = [];
    for (var i = 0; i < n; i++) {
      var u = n > 1 ? i / (n - 1) : 0, hh = kind === 0 ? h + u * 70 : (kind === 1 ? h + (u > 0.5 ? 180 : 0) + u * 20 : h + Math.round(u * 2) * 120);
      out.push(hsl(hh, 70 + 20 * Math.sin(u * 3), 82 - u * 58));
    }
    return out;
  }
  SF.widgets = SF.widgets || {};
  SF.widgets.palette = function (api) {
    var el = api.el, tx = function (kk) { return api.pick(PX[kk]); };
    var darkFirst = api.S.tool === 'gradientMap';
    // the stop count and colours go in one live update; the last set saves and redraws the controls
    function use(cols, keepOrder) {
      cols = cols.slice(0, 5);
      if (darkFirst && !keepOrder) { cols.sort(function (a, b) { return lum(a) - lum(b); }); }
      if (cols.length < 2) { return; }
      api.set('stops', String(cols.length), { noSave: true });
      for (var i = 0; i < cols.length; i++) { api.set('color' + (i + 1), cols[i], i === cols.length - 1 ? { rerender: true } : { noSave: true }); }
    }
    function current() {
      var p = api.p(), n = Math.round(num(p.stops, 3)), out = [];
      for (var i = 1; i <= n; i++) { out.push(p['color' + i]); }
      return out;
    }
    var g = el('div', { class: 'group cpal-ed' }, [el('div', { class: 'group-title', text: tx('title') })]);
    var row = el('div', { class: 'cpal-grid' });
    PALETTES.forEach(function (pl) {
      var cols = pl[3], nm = api.lang() === 'ar' ? pl[2] : pl[1];
      var bar = 'linear-gradient(90deg,' + cols.map(function (c, i) { return c + ' ' + Math.round(i / (cols.length - 1) * 100) + '%'; }).join(',') + ')';
      row.appendChild(el('button', { class: 'cpal-item', title: nm, 'aria-label': nm,
        html: '<i style="background:' + bar + '"></i><span>' + api.esc(nm) + '</span>', onclick: function () { use(cols); } }));
    });
    g.appendChild(row);
    g.appendChild(el('div', { class: 'cpal-actions' }, [
      el('button', { class: 'cpal-btn', title: tx('shuffleHint'), html: api.icon('shuffle') + '<span>' + api.esc(tx('shuffle')) + '</span>',
        onclick: function () { use(harmony(Math.max(2, Math.round(num(api.p().stops, 3))))); } }),
      el('button', { class: 'cpal-btn', title: tx('reverseHint'), html: api.icon('swap') + '<span>' + api.esc(tx('reverse')) + '</span>',
        onclick: function () { use(current().reverse(), true); } })
    ]));
    return g;
  };
})();
