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
        basedOn: ['يعتمد على', ['الألوان', 'الشفافية']],
        dims: ['الاتجاه', ['كل الاتجاهات', 'أفقي', 'عمودي']],
        composite: ['الدمج', ['التوهج خلف الطبقة', 'التوهج فوق الطبقة', 'التوهج فقط']],
        pulse: { ar: 'النبض', group: 'motion' }, pulseSpeed: { ar: 'سرعة النبض', group: 'motion', vis: function (p) { return p.pulse > 0; } },
        flicker: { ar: 'الوميض', group: 'motion' }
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
        sweep: { ar: 'الحركة', group: 'motion' }, sweepSpeed: { ar: 'سرعة الحركة', group: 'motion', vis: function (p) { return p.sweep > 0; } }, flicker: { ar: 'الوميض', group: 'motion' }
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
    }
  });
})();
