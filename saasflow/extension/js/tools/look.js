/* SaaSFlow panel - Looks catalogue (2.0) */
(function () {
  'use strict';
  var SF = window.SF, k = SF.tk;
  SF.tools.add({
    glow: {
      sec: 'look.glow', need: 'layers', preview: 'text',
      icon: '<circle cx="12" cy="12" r="3.6"/><circle cx="12" cy="12" r="7" opacity=".5"/><circle cx="12" cy="12" r="10" opacity=".22"/>',
      name: ['Glow', 'توهّج حقيقي'],
      kw: ['glow bloom light neon shine radiance halo', 'توهج اضاءة نيون لمعان هالة ضوء'],
      desc: ['A real multi-layer glow: up to four passes, each wider and softer, in the layer’s own colours or yours.', 'توهّج حقيقي من عدة طبقات: حتى ٤ طبقات، كل وحدة أعرض وأنعم، بألوان الطبقة نفسها أو بألوانك.'],
      c: {
        threshold: 'العتبة', radius: 'نصف القطر', intensity: 'الشدة', passes: 'عدد طبقات التوهج', spread: 'التمدد بين الطبقات', falloff: 'التلاشي',
        colors: ['اللون', ['ألوان الطبقة', 'لون واحد', 'لونين']],
        colorA: { ar: 'اللون الأول', vis: function (p) { return p.colors !== 'original'; } },
        colorB: { ar: 'اللون الثاني', vis: function (p) { return p.colors === 'ab'; } },
        midpoint: { ar: 'توازن اللونين', vis: function (p) { return p.colors === 'ab'; } },
        basedOn: ['يعتمد على', ['تلقائي', 'الألوان', 'الشفافية']],
        dims: ['الاتجاه', ['كل الاتجاهات', 'أفقي', 'عمودي']],
        composite: ['الدمج', ['التوهج خلف الطبقة', 'التوهج فوق الطبقة', 'التوهج فقط']],
        pulse: { ar: 'النبض', group: 'anim' }, pulseSpeed: { ar: 'سرعة النبض', group: 'anim', vis: function (p) { return p.pulse > 0; } },
        flicker: { ar: 'الوميض', group: 'anim' }
      }
    },
    bloom: {
      sec: 'look.glow', need: 'none', preview: 'ui',
      icon: '<rect x="3" y="5" width="18" height="14" rx="2.5" opacity=".45"/><circle cx="9" cy="11" r="2.2"/><path d="M9 5.5v1.6M9 15v1.6M3.6 11h1.6M12.8 11h1.6M5.2 7.2l1.1 1.1M11.7 13.7l1.1 1.1M12.8 7.2l-1.1 1.1M6.3 13.7l-1.1 1.1"/>',
      name: ['Bloom', 'بلوم الإضاءة'],
      kw: ['bloom glow light highlights cinematic anamorphic streak', 'بلوم توهج اضاءة سينمائي خط ضوئي'],
      desc: ['Bright parts of the whole frame bleed soft light, with an optional anamorphic streak.', 'الأجزاء المضيئة في الكادر كله تنشر ضوءًا ناعمًا، مع خط ضوئي سينمائي اختياري.'],
      c: { threshold: 'العتبة', radius: 'نصف القطر', intensity: 'الشدة', core: 'قوة المركز', streak: 'الخط الأفقي', tintOn: 'تلوين', tint: { ar: 'لون التلوين', vis: function (p) { return !!p.tintOn; } }, mix: 'المزج' }
    },
    lightRays: {
      sec: 'look.glow', need: 'layers', preview: 'text',
      icon: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
      name: ['Light Rays', 'أشعة الضوء'],
      kw: ['light rays god rays volumetric beams shine', 'اشعة ضوء حزم شعاع نور'],
      desc: ['Beams of light stream out of the layer from a point you choose; they can sweep and flicker.', 'حزم ضوء تخرج من الطبقة من نقطة تختارها، ويمكن أن تتحرك وتومض.'],
      c: {
        intensity: 'الشدة', radius: 'حجم المصدر', softness: 'النعومة', shape: ['الشكل', ['دائري', 'مربع']], direction: 'الاتجاه',
        fromSource: 'لون من الطبقة', color: { ar: 'اللون', vis: function (p) { return p.fromSource === false; } },
        originX: 'المصدر أفقيًا', originY: 'المصدر عموديًا',
        sweep: { ar: 'الحركة', group: 'anim' }, sweepSpeed: { ar: 'سرعة الحركة', group: 'anim', vis: function (p) { return p.sweep > 0; } }, flicker: { ar: 'الوميض', group: 'anim' }
      }
    },
    lensFlare: {
      sec: 'look.glow', need: 'none', preview: 'ui',
      icon: '<circle cx="7" cy="7" r="3"/><path d="M7 1.8v1.4M7 10.8v1.4M1.8 7h1.4M10.8 7h1.4"/><circle cx="14" cy="14" r="1.6" opacity=".6"/><circle cx="18.5" cy="18.5" r="2.6" opacity=".4"/>',
      name: ['Lens Flare', 'وهج العدسة'],
      kw: ['lens flare sun light optical anamorphic', 'وهج عدسة شمس ضوء'],
      desc: ['A lens flare on its own layer, added onto the frame. It can drift, sweep across or follow a layer.', 'وهج عدسة في طبقة خاصة يُضاف فوق الكادر، يتحرك أو يعبر الشاشة أو يتبع طبقة.'],
      extras: [k.LENGTH(4)],
      c: {
        lens: ['العدسة', ['زوم 50-300 مم', 'ثابتة 35 مم', 'ثابتة 105 مم']], brightness: 'السطوع', center: { ar: 'مركز الوهج', def: null },
        path: ['الحركة', ['ثابت', 'انجراف خفيف', 'يعبر الشاشة', 'يتبع طبقة']],
        follow: { ar: 'الطبقة المتبوعة', vis: function (p) { return p.path === 'follow'; } },
        speed: { ar: 'السرعة', vis: function (p) { return p.path === 'drift'; } }, flicker: 'الوميض', fadeIn: { ar: 'الظهور التدريجي', group: 'timing' }, mix: 'المزج'
      }
    },

    // ---------------------------------------------------------------- reflections
    reflection: {
      sec: 'look.reflect', need: 'layers', preview: 'text',
      icon: '<rect x="6" y="3" width="12" height="8" rx="2"/><path d="M3 13h18"/><rect x="6" y="15" width="12" height="6" rx="2" opacity=".35"/>',
      name: ['Reflection', 'الانعكاس'],
      kw: ['reflection mirror floor shadow flip glossy', 'انعكاس مرآة ارضية ظل قلب لامع'],
      desc: ['A live mirrored copy of the layer: a full reflection, a black shadow only, or tinted. Set its side, fade length, gap, stretch, skew and blur. It follows the layer, 3D included.', 'نسخة معكوسة حية من الطبقة: انعكاس كامل، أو ظل أسود فقط، أو ملوّن. تتحكم بالجهة وطول التلاشي والمسافة والتمدد والميلان والبلور، ويتبع الطبقة حتى في 3D.'],
      c: {
        mode: ['النوع', ['انعكاس كامل', 'ظل فقط', 'ملوّن']], side: ['الجهة', ['الأسفل', 'الأعلى', 'اليسار', 'اليمين']],
        opacity: 'الشفافية', length: 'نسبة الظهور', softness: 'نعومة التلاشي', gap: 'المسافة', stretch: 'التمدد', skew: 'الميلان', blur: 'البلور',
        color: { ar: 'اللون', vis: function (p) { return p.mode !== 'full'; } },
        tint: { ar: 'قوة التلوين', vis: function (p) { return p.mode === 'tint'; } }
      }
    },
    waterReflect: {
      sec: 'look.reflect', need: 'layers', preview: 'text',
      icon: '<rect x="6" y="3" width="12" height="8" rx="2"/><path d="M3 14c2-1.3 4-1.3 6 0s4 1.3 6 0 4-1.3 6 0M3 18.5c2-1.3 4-1.3 6 0s4 1.3 6 0 4-1.3 6 0" opacity=".55"/>',
      name: ['Water Reflection', 'انعكاس على الماء'],
      kw: ['water reflection waves ripple lake sea mirror', 'انعكاس ماء موج تموج بحر بحيرة'],
      desc: ['The layer reflected in moving water: waves, turbulence and a water tint, looping on their own.', 'انعكاس الطبقة على ماء متحرك: أمواج وتموجات ولون للماء، تتحرك باستمرار.'],
      c: {
        opacity: 'الشفافية', length: 'نسبة الظهور', gap: 'خط الماء', stretch: 'التمدد', waveHeight: 'ارتفاع الموج', waveWidth: 'عرض الموج',
        speed: { ar: 'سرعة الموج', group: 'anim' }, turbulence: 'الاضطراب', color: 'لون الماء', tint: 'قوة لون الماء', blur: 'البلور'
      }
    },

    // ---------------------------------------------------------------- shadows & depth
    castShadow: {
      sec: 'look.shadow', need: 'layers', preview: 'text',
      icon: '<rect x="9" y="3" width="7" height="12" rx="1.5"/><path d="M9 15l-6 5h7l6-5z" opacity=".45"/><path d="M2.5 20.5h19"/>',
      name: ['Cast Shadow', 'ظل ساقط على الأرض'],
      kw: ['cast shadow floor perspective light sun ground', 'ظل ساقط ارضية منظور ضوء شمس'],
      desc: ['A shadow lying on the floor behind the layer, angled by the light. Set its length, fade and softness.', 'ظل ممدود على الأرض خلف الطبقة بزاوية الضوء، مع التحكم بطوله وتلاشيه ونعومته.'],
      c: { angle: 'زاوية الضوء', length: 'طول الظل', opacity: 'الشفافية', fade: 'التلاشي', blur: 'النعومة', gap: 'مستوى الأرض', color: 'اللون' }
    },
    longShadow: {
      sec: 'look.shadow', need: 'layers', preview: 'text',
      icon: '<rect x="4" y="4" width="9" height="9" rx="1.5"/><path d="M13 6l7 7v7h-7l-7-7h7z" opacity=".4"/>',
      name: ['Long Shadow', 'الظل الطويل'],
      kw: ['long shadow flat design diagonal extrude', 'ظل طويل فلات ديزاين مائل'],
      desc: ['A flat-design long shadow that stretches out in one direction.', 'ظل طويل بأسلوب الفلات ديزاين يمتد باتجاه واحد.'],
      c: { angle: 'الاتجاه', length: 'الطول', color: 'اللون', opacity: 'الشفافية', blur: 'النعومة' }
    },
    contactShadow: {
      sec: 'look.shadow', need: 'layers', preview: 'ui',
      icon: '<rect x="7" y="3" width="10" height="10" rx="2"/><ellipse cx="12" cy="19" rx="7" ry="2" opacity=".45"/>',
      name: ['Contact Shadow', 'ظل التلامس'],
      kw: ['contact shadow floor grounded soft ambient occlusion lift', 'ظل تلامس ارضية ظل ناعم رفع'],
      desc: ['A soft pool of shadow on the floor under the layer. It shrinks and fades when the layer lifts off and grows back when it lands.', 'بقعة ظل ناعمة على الأرض تحت الطبقة، تصغر وتخف لما ترتفع الطبقة وترجع لما تنزل.'],
      c: {
        floor: { ar: 'مستوى الأرض', hint: ['The floor is the layer’s bottom at the playhead when you apply, moved by this offset.', 'الأرض تكون عند أسفل الطبقة في لحظة التطبيق، وهذا الخيار يحركها للأعلى أو الأسفل.'] },
        width: 'العرض', height: 'الارتفاع', opacity: 'الشفافية', blur: 'النعومة', falloff: 'التلاشي عند الارتفاع', color: 'اللون'
      }
    },

    // ---------------------------------------------------------------- outlines
    outline: {
      sec: 'look.outline', need: 'layers', preview: 'text',
      icon: '<path d="M6 18L11 5h2l5 13"/><path d="M8.2 13h7.6" /><rect x="2.5" y="2.5" width="19" height="19" rx="4" opacity=".35"/>',
      name: ['Outline', 'الحد الخارجي'],
      kw: ['outline stroke border edge glow text stroke', 'حد خارجي ستروك اطار حواف توهج'],
      desc: ['A solid or glowing outline around the layer’s real shape (text, logos, cut-outs), with a pulse.', 'حد حول الشكل الحقيقي للطبقة (نص، شعار، صورة مقصوصة)، صلب أو متوهج، مع نبض اختياري.'],
      c: {
        width: 'السماكة', color: 'اللون', opacity: 'الشفافية', softness: 'النعومة', glow: 'التوهج',
        glowSize: { ar: 'حجم التوهج (0 = تلقائي)', vis: function (p) { return p.glow > 0; } },
        pulse: { ar: 'النبض', group: 'anim' }, pulseSpeed: { ar: 'سرعة النبض', group: 'anim', vis: function (p) { return p.pulse > 0; } }
      }
    },
    dashedBorder: {
      sec: 'look.outline', need: 'layers', preview: 'ui',
      icon: '<rect x="3" y="5" width="18" height="14" rx="3" stroke-dasharray="3 2.4"/>',
      name: ['Dashed Border', 'إطار متقطع'],
      kw: ['dashed border marching ants frame outline draw on', 'اطار متقطع خط متحرك حدود رسم'],
      desc: ['A rounded dashed frame around the layer that draws itself on and marches.', 'إطار متقطع بزوايا دائرية حول الطبقة، يرسم نفسه ثم يتحرك.'],
      c: {
        padding: 'الهامش', roundness: 'استدارة الزوايا', width: 'السماكة', color: 'اللون', dash: 'طول الخط', gap: 'المسافة بين الخطوط',
        speed: { ar: 'سرعة الحركة', group: 'anim' },
        drawOn: { ar: 'رسم تدريجي', group: 'timing' },
        drawTime: { ar: 'مدة الرسم', group: 'timing', vis: function (p) { return p.drawOn !== false; } },
        easing: { ar: 'التسارع', ui: 'chips', items: k.EASE_AR, group: 'timing', vis: function (p) { return p.drawOn !== false; } },
        start: { ar: 'وقت البداية', group: 'timing' }
      }
    }
  });
})();
