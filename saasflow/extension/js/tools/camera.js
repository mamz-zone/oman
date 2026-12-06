/* SaaSFlow panel - Camera catalogue (2.0): shakes, camera rigs, lens & frame */
(function () {
  'use strict';
  var SF = window.SF, k = SF.tk;
  var SHAPE = { ar: 'شكل الاهتزاز', ui: 'chips', items: k.SHAPE_AR };
  var COMMON = { blur: { ar: 'موشن بلور', group: 'look' }, edges: ['الحواف', k.EDGES_AR], seed: 'العشوائية (البذرة)' };
  function c(o) { var r = {}, x; for (x in COMMON) { r[x] = COMMON[x]; } for (x in o) { r[x] = o[x]; } return r; }
  SF.tools.add({
    camShake: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<rect x="5" y="6.5" width="14" height="11" rx="2"/><path d="M2.5 9v6M21.5 9v6"/><path d="M9 12h6" opacity=".5"/>',
      name: ['Camera Shake', 'اهتزاز الكاميرا'],
      kw: ['camera shake wiggle earthquake handheld rumble vibration', 'اهتزاز كاميرا هزة رجفة ويقل'],
      desc: ['Shakes the whole frame. Constant, or building up to a peak in the middle and calming down, with real random motion.', 'يهز الكادر كله: ثابت طول المدة، أو يبدأ تدريجيًا ويكون أقوى بالمنتصف ثم يهدأ، بعشوائية حقيقية مثل الويقل.'],
      extras: [k.LENGTH(2)],
      c: c({ amount: 'القوة', rotation: 'الدوران', zoom: 'اهتزاز الزوم', frequency: 'التردد', roughness: 'الخشونة', axis: ['المحور', ['الاتجاهين', 'أفقي', 'عمودي']], shape: SHAPE })
    },
    handheld: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<path d="M7 18.5c-1.6-1.3-2.5-3.3-2.5-5.5"/><rect x="8" y="7" width="10" height="8" rx="2"/><path d="M18 9.5l3-1.5v6l-3-1.5"/>',
      name: ['Handheld', 'كاميرا محمولة'],
      kw: ['handheld camera documentary breathing walk drift organic', 'كاميرا محمولة باليد تنفس مشي وثائقي'],
      desc: ['A slow, organic handheld drift with breathing zoom and an optional walking bob.', 'حركة كاميرا محمولة باليد هادئة وطبيعية، مع تنفّس بسيط وخطوات مشي اختيارية.'],
      extras: [k.LENGTH(5)],
      c: c({ amount: 'القوة', rotation: 'الدوران', speed: 'السرعة', breathing: 'التنفس', walk: 'خطوات المشي', stepRate: { ar: 'سرعة الخطوات', vis: function (p) { return p.walk > 0; } }, shape: SHAPE })
    },
    earthquake: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<path d="M2.5 15.5l3-3 2.5 4 3-8 3 7 2.5-3 2 2 3-3"/><path d="M3 20h18" opacity=".5"/>',
      name: ['Earthquake', 'زلزال'],
      kw: ['earthquake rumble quake heavy shake explosion', 'زلزال هزة قوية انفجار'],
      desc: ['A heavy rumble with fast tremor, random aftershocks and vertical blur.', 'هزة ثقيلة مع رجفة سريعة وهزات ارتدادية عشوائية وبلور عمودي.'],
      extras: [k.LENGTH(3)],
      c: c({ magnitude: 'القوة', rumble: 'الرجفة', frequency: 'التردد', tilt: 'الميلان', aftershocks: 'الهزات الارتدادية', dust: 'البلور العمودي', shape: SHAPE })
    },
    impactShake: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<path d="M12 3l1.8 5.2 5.2.6-4 3.4 1.4 5.3L12 14.6l-4.4 2.9 1.4-5.3-4-3.4 5.2-.6z"/>',
      name: ['Impact Shake', 'اهتزاز الضربة'],
      kw: ['impact hit punch slam bass drop shake', 'ضربة صدمة لكمة هزة'],
      desc: ['One hit: a kick in a direction that dies away, with a punch-in zoom and a rotation kick.', 'ضربة وحدة: دفعة باتجاه تختاره ثم تتلاشى، مع زوم سريع ولفة خفيفة.'],
      extras: [k.LENGTH(1.5)],
      c: c({ strength: 'القوة', direction: 'الاتجاه', frequency: 'التردد', decay: 'سرعة التلاشي', punch: 'زوم الضربة', kick: 'لفة الضربة', jitter: 'الرجفة', hit: { ar: 'وقت الضربة', group: 'timing' } })
    },
    shakeFlash: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<path d="M13 2.5L6 13h5l-1 8.5 7-10.5h-5z"/><path d="M3 6.5v4M21 13.5v4" opacity=".5"/>',
      name: ['Shake + Flash', 'اهتزاز مع فلاش'],
      kw: ['shake flash white flash impact transition glow', 'اهتزاز فلاش وميض ضربة'],
      desc: ['A shake that hits with a flash of light and a glow.', 'اهتزاز يبدأ بوميض ضوء وتوهّج.'],
      extras: [k.LENGTH(1.2)],
      c: c({ amount: 'القوة', frequency: 'التردد', rotation: 'الدوران', flash: 'قوة الفلاش', flashLength: 'مدة الفلاش', flashColor: 'لون الفلاش', glow: 'التوهج', shape: SHAPE })
    },
    shakeLens: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3.5" opacity=".6"/><path d="M2.5 9v6M21.5 9v6" opacity=".5"/>',
      name: ['Lens Shake', 'اهتزاز مع تأثير العدسة'],
      kw: ['lens shake distortion chromatic aberration fringe zoom blur', 'اهتزاز عدسة تشوه انحراف لوني بلور'],
      desc: ['A shake with lens distortion, colour fringing and zoom blur that pulse with it.', 'اهتزاز مع تشوّه العدسة وانحراف الألوان وبلور زووم يتحركون معه.'],
      extras: [k.LENGTH(2)],
      c: c({ amount: 'القوة', frequency: 'التردد', distortion: 'تشوه العدسة', chroma: 'انحراف الألوان', zoomBlur: 'بلور الزوم', shape: SHAPE })
    },
    beatShake: {
      sec: 'cam.shake', need: 'none', preview: 'ui',
      icon: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
      name: ['Beat Shake', 'اهتزاز على الإيقاع'],
      kw: ['beat shake bpm music rhythm markers sync', 'اهتزاز ايقاع موسيقى نبضات ماركر'],
      desc: ['Hits on every beat (BPM) or on the markers of a layer, like your music track.', 'يهتز مع كل نبضة (BPM) أو مع ماركرات طبقة، مثل ملف الموسيقى.'],
      c: c({ bpm: 'النبضات بالدقيقة', every: ['يهتز على', ['كل نبضة', 'كل نبضتين', 'كل ٤ نبضات', 'بين النبضات']], offset: { ar: 'إزاحة', group: 'timing' },
        strength: 'القوة', decay: 'سرعة التلاشي', punch: 'زوم الضربة', markers: 'طبقة الماركرات' })
    },
    camRig: {
      sec: 'cam.moves', need: 'none', preview: 'ui',
      icon: '<rect x="3" y="8" width="12" height="9" rx="2"/><path d="M15 11l5-3v9l-5-3"/><circle cx="7" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/>',
      name: ['3D Camera Rig', 'رِق كاميرا ثلاثي الأبعاد'],
      kw: ['camera rig 3d dolly truck pedestal orbit tilt roll lens', 'كاميرا ثلاثية الابعاد دوران ميلان عدسة'],
      desc: ['A 3D camera on a controller: dolly, truck, pedestal, orbit, tilt, roll and lens in one place. Keyframe the sliders in After Effects.', 'كاميرا ثلاثية الأبعاد على متحكم واحد: تقدّم، جانبي، رفع، دوران، ميلان، لفّة وعدسة. حط كيفريمات على السلايدرات في الأفتر.'],
      c: { dolly: 'تقدم/تراجع (Z)', truck: 'يمين/يسار (X)', pedestal: 'فوق/تحت (Y)', orbit: 'الدوران حول المشهد', tilt: 'الميلان', roll: 'اللفة', lens: 'العدسة (مم)', drift: 'اهتزاز خفيف', dof: 'عمق الميدان', blurLevel: { ar: 'قوة البلور', vis: function (p) { return !!p.dof; } } }
    },
    orbitCam: {
      sec: 'cam.moves', need: 'none', preview: 'ui',
      icon: '<ellipse cx="12" cy="12" rx="9" ry="4"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M19.5 8.5l1.5-.5-.3 1.6" />',
      name: ['Orbit Camera', 'كاميرا مدارية'],
      kw: ['orbit camera circle around 360 turntable', 'كاميرا مدار دوران حول'],
      desc: ['A 3D camera that circles a layer (or the centre) continuously, with an ease in.', 'كاميرا ثلاثية الأبعاد تدور حول طبقة (أو المنتصف) باستمرار، مع بداية ناعمة.'],
      c: { speed: 'السرعة', startAngle: 'زاوية البداية', tilt: 'الميلان', distance: 'المسافة', bob: 'تمايل', target: 'الطبقة المحورية', ease: { ar: 'نعومة البداية', group: 'timing' } }
    },
    dollyZoom: {
      sec: 'cam.moves', need: 'none', preview: 'ui',
      icon: '<path d="M3 6l6 6-6 6M21 6l-6 6 6 6"/><rect x="10" y="9" width="4" height="6" rx="1"/>',
      name: ['Dolly Zoom', 'دولي زوم (فيرتيغو)'],
      kw: ['dolly zoom vertigo hitchcock zolly', 'دولي زوم فيرتيغو دوخة'],
      desc: ['The camera pulls back while the lens zooms in: the subject keeps its size, the background stretches.', 'الكاميرا ترجع والعدسة تقرب: الموضوع يبقى بنفس الحجم والخلفية تتمدد.'],
      extras: [k.LENGTH(3)],
      c: { strength: 'القوة', easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR }, subject: 'عمق الموضوع' }
    },
    kenBurns: {
      sec: 'cam.moves', need: 'layers', preview: 'ui',
      icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="7" y="8" width="10" height="8" rx="1" opacity=".55"/><path d="M14 13l3 3"/>',
      name: ['Ken Burns', 'كين بيرنز'],
      kw: ['ken burns pan zoom photo slow push documentary', 'تكبير بطيء صورة تحريك وثائقي'],
      desc: ['A slow push or pull with a pan across a still — over the layer’s length.', 'تكبير أو تصغير بطيء مع تحريك على الصورة، طول مدة الطبقة.'],
      c: { from: 'حجم البداية', to: 'حجم النهاية', panX: 'تحريك أفقي', panY: 'تحريك عمودي', rotate: 'الدوران', easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR } }
    },
    vignette: {
      sec: 'cam.lens', need: 'none', preview: 'ui',
      icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><ellipse cx="12" cy="12" rx="6" ry="4" opacity=".55"/>',
      name: ['Vignette', 'التعتيم الجانبي (فينييت)'],
      kw: ['vignette dark edges cinematic frame', 'فينييت تعتيم الحواف سينمائي'],
      desc: ['Soft, darkened edges over the whole frame.', 'حواف معتمة وناعمة فوق الكادر كله.'],
      c: { amount: 'القوة', size: 'الحجم', softness: 'النعومة', roundness: 'الاستدارة', color: 'اللون', offsetY: 'الإزاحة العمودية' }
    },
    letterbox: {
      sec: 'cam.lens', need: 'none', preview: 'ui',
      icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8h18M3 16h18"/>',
      name: ['Letterbox', 'أشرطة سينمائية'],
      kw: ['letterbox cinematic bars widescreen aspect ratio 2.39', 'اشرطة سينمائية شاشة عريضة نسبة العرض'],
      desc: ['Cinematic bars at any aspect ratio that slide in and out.', 'أشرطة سينمائية بأي نسبة عرض، تدخل وتطلع بحركة.'],
      c: { ratio: ['النسبة', ['2.39:1', '2:1', '1.85:1', '4:3', '1:1', '9:16']], color: 'اللون', mode: ['الحركة', ['دخول', 'خروج', 'دخول وخروج', 'ثابت']],
        duration: { ar: 'مدة الحركة', group: 'timing' }, easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR }, extra: 'سماكة إضافية' }
    }
  });
})();
