/* SaaSFlow panel - generators: backgrounds (Gradient, Grid, Blobs: the whole comp long, at the bottom),
 * annotations (Arrow, Mark Around, Callout) and animated shapes (Animated Shape, Wave Lines, Liquid Blob) */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S, EASE_AR = TL.EASE_AR, MODE_AR = TL.MODE_AR, START = TL.START;
  var T = { group: 'timing' }, LK = { group: 'look' }, AN = { group: 'anim' };
  function A(o, more) { var r = {}, k; for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } } for (k in more) { if (more.hasOwnProperty(k)) { r[k] = more[k]; } } return r; }
  var EASING = { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' };
  var MODE = { ar: 'الوضع', ui: 'chips', items: MODE_AR, group: 'timing' };
  var DELAY = S('التأخير قبل البدء', 0, 10, 0.05, 's', A(T, { hint: ['Seconds after the layer starts (it starts at the playhead).', 'ثوانٍ بعد بداية الطبقة (والطبقة تبدأ من مؤشر الوقت).'] }));
  var MOTION = { ar: 'الحركة', ui: 'chips', items: ['انجراف', 'دوران', 'نبض', 'ثابت'], group: 'anim' };

  SF.tools.add({
    // ---------------------------------------------------------------- backgrounds
    gradientBg: {
      sec: 'gen.bg', need: 'none', preview: 'gradientBg',
      icon: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 15c4-5 9 2 18-5" opacity=".6"/><circle cx="8" cy="9" r="2" fill="currentColor" stroke="none" opacity=".5"/>',
      name: ['Gradient Background', 'خلفية متدرجة'],
      kw: ['gradient background mesh four colour color animated bg backdrop aurora soft linear radial grain', 'خلفية تدرج متدرجة ألوان أربعة متحركة شفق ناعمة خطي دائري حبيبات'],
      desc: ['A full-frame background of four colours that blend into each other and drift, turn or breathe; or a linear or radial ramp that moves. Film grain on top keeps it from banding.',
        'خلفية بكامل الإطار من أربعة ألوان تمتزج ببعض وتنجرف أو تدور أو تنبض، أو تدرج خطي أو دائري متحرك، مع حبيبات خفيفة تمنع التخطيط في الألوان.'],
      c: {
        style: { ar: 'النوع', ui: 'chips', items: ['أربعة ألوان', 'خطي', 'دائري'] },
        color1: { ar: 'اللون 1', group: 'look' }, color2: { ar: 'اللون 2', group: 'look' },
        color3: { ar: 'اللون 3', group: 'look', vis: function (p) { return p.style === 'four' || !p.style; } },
        color4: { ar: 'اللون 4', group: 'look', vis: function (p) { return p.style === 'four' || !p.style; } },
        motion: MOTION,
        speed: S('السرعة', 0, 3, 0.01, 'x', AN),
        amount: S('مقدار الحركة', 0, 100, 1, '%', AN),
        angle: S('الزاوية', -180, 180, 1, '°', A(LK, { vis: function (p) { return p.style === 'linear'; } })),
        blend: S('النعومة', 1, 400, 1, '', A(LK, { vis: function (p) { return p.style === 'four' || !p.style; } })),
        grain: S('الحبيبات', 0, 30, 0.5, '%', LK)
      },
      presets: [
        { n: ['Purple dream', 'حلم بنفسجي'], p: { style: 'four', color1: '#7c3aed', color2: '#ec4899', color3: '#0ea5e9', color4: '#1e1b4b', motion: 'drift', speed: 0.2 } },
        { n: ['Sunset', 'غروب'], p: { style: 'four', color1: '#f97316', color2: '#db2777', color3: '#fde047', color4: '#4c1d95', motion: 'drift', speed: 0.15, amount: 55 } },
        { n: ['Spotlight', 'بقعة ضوء'], p: { style: 'radial', color1: '#312e81', color2: '#030014', motion: 'pulse', amount: 25, speed: 0.3 } },
        { n: ['Turning sweep', 'مسح دوّار'], p: { style: 'linear', color1: '#22d3ee', color2: '#7c3aed', motion: 'rotate', speed: 0.1, amount: 100 } }
      ]
    },
    gridBg: {
      sec: 'gen.bg', need: 'none', preview: 'gridBg',
      icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" opacity=".6"/>',
      name: ['Grid Background', 'خلفية شبكة'],
      kw: ['grid background lines dots cross pattern blueprint tech scroll moving bg graph paper', 'شبكة خلفية خطوط نقاط تقاطع نمط مخطط تقني متحركة ورق رسم بياني'],
      desc: ['A tech-style grid of lines, dots or crosses that covers the frame and scrolls in any direction, over a dark backdrop. It wraps seamlessly, so it loops forever.',
        'شبكة بأسلوب تقني من خطوط أو نقاط أو علامات + تغطي الإطار وتتحرك بأي اتجاه فوق خلفية داكنة، وتتكرر بدون فواصل فتلف للأبد.'],
      c: {
        style: { ar: 'النمط', ui: 'chips', items: ['خطوط', 'نقاط', 'تقاطعات'] },
        spacing: S('المسافة', 8, 600, 1, 'px'),
        size: S('السماكة / الحجم', 0.5, 40, 0.5, 'px', LK),
        color: { ar: 'اللون', group: 'look' },
        opacity: S('الشفافية', 0, 100, 1, '%', LK),
        scroll: { ar: 'اتجاه الحركة', items: ['بدون', 'للأعلى', 'للأسفل', 'لليسار', 'لليمين', 'قطري'], group: 'anim' },
        speed: S('السرعة', 0, 600, 1, 'px/s', A(AN, { vis: function (p) { return p.scroll !== 'none'; } })),
        backdrop: { ar: 'خلفية مصمتة', group: 'look' },
        bgColor: { ar: 'لون الخلفية', group: 'look', vis: function (p) { return p.backdrop !== false; } }
      },
      presets: [
        { n: ['Blueprint', 'مخطط أزرق'], p: { style: 'lines', color: '#93c5fd', bgColor: '#0c1a3a', opacity: 25, spacing: 60, scroll: 'none' } },
        { n: ['Dot matrix', 'نقاط'], p: { style: 'dots', size: 2.5, spacing: 40, opacity: 35, scroll: 'up', speed: 20 } },
        { n: ['Retro floor', 'أرضية ريترو'], p: { style: 'lines', color: '#f0abfc', bgColor: '#160427', opacity: 45, size: 2, spacing: 100, scroll: 'down', speed: 120 } },
        { n: ['Crosses', 'علامات +'], p: { style: 'cross', size: 2, spacing: 90, opacity: 30, scroll: 'diag', speed: 25 } }
      ]
    },
    blobsBg: {
      sec: 'gen.bg', need: 'none', preview: 'blobsBg',
      icon: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="10" r="4" fill="currentColor" stroke="none" opacity=".45"/><circle cx="15.5" cy="15" r="3.5" fill="currentColor" stroke="none" opacity=".3"/>',
      name: ['Blob Background', 'خلفية فقاعات ملونة'],
      kw: ['blob background soft colour color orbs glow blur moving abstract bg aurora mesh lava', 'خلفية فقاعات كرات ملونة ناعمة ضبابية متحركة تجريدية توهج'],
      desc: ['Big soft colour blobs that float and breathe behind everything, blurred together into a glowing abstract background.',
        'فقاعات ألوان كبيرة وناعمة تطفو وتتنفس خلف كل شيء، ومموّهة مع بعض لتصير خلفية تجريدية متوهجة.'],
      c: {
        count: S('عدد الفقاعات', 1, 8, 1, ''),
        size: S('الحجم', 5, 150, 1, '%'),
        color1: { ar: 'اللون 1', group: 'look' }, color2: { ar: 'اللون 2', group: 'look' }, color3: { ar: 'اللون 3', group: 'look' },
        softness: S('النعومة', 0, 600, 1, 'px', LK),
        opacity: S('شفافية الفقاعات', 0, 100, 1, '%', LK),
        backdrop: { ar: 'خلفية مصمتة', group: 'look' },
        bgColor: { ar: 'لون الخلفية', group: 'look', vis: function (p) { return p.backdrop !== false; } },
        speed: S('السرعة', 0, 3, 0.01, 'x', AN),
        travel: S('مدى الحركة', 0, 100, 1, '%', AN),
        seed: S('التوزيع العشوائي', 1, 100, 1, '', AN)
      },
      presets: [
        { n: ['Brand glow', 'توهج بنفسجي'], p: { color1: '#7c3aed', color2: '#ec4899', color3: '#06b6d4', count: 5 } },
        { n: ['Ocean', 'محيط'], p: { color1: '#0ea5e9', color2: '#14b8a6', color3: '#6366f1', bgColor: '#020617', count: 6, speed: 0.15 } },
        { n: ['Warm', 'دافئ'], p: { color1: '#f97316', color2: '#f43f5e', color3: '#facc15', bgColor: '#1c0a05', count: 4 } },
        { n: ['Light & airy', 'فاتح'], p: { color1: '#c4b5fd', color2: '#fbcfe8', color3: '#bae6fd', bgColor: '#f8fafc', opacity: 70, softness: 300 } }
      ]
    },

    // ---------------------------------------------------------------- annotations
    arrowDraw: {
      sec: 'gen.annot', need: 'none', preview: 'arrowDraw',
      icon: '<path d="M4 18C8 8 13 6 19 6"/><path d="M15 3.5 19.5 6 16 9.8"/>',
      name: ['Arrow', 'سهم'],
      kw: ['arrow draw pointer curved hand drawn sketch annotation point to callout dashed line', 'سهم رسم مؤشر منحني مرسوم باليد إشارة توضيح خط متقطع'],
      desc: ['A straight, curved or hand-drawn arrow that draws itself on, its head riding the tip of the line. With a layer selected it points straight at it.',
        'سهم مستقيم أو منحني أو مرسوم باليد يرسم نفسه، ورأسه يتحرك مع طرف الخط. وإذا حددت طبقة يتجه لها مباشرة.'],
      c: {
        length: S('الطول', 10, 3000, 1, 'px'),
        angle: S('الزاوية', -180, 180, 1, '°'),
        bend: S('الانحناء', -150, 150, 1, '%'),
        wobble: S('ارتجاف اليد', 0, 40, 0.5, 'px', LK),
        thickness: S('السماكة', 0.5, 60, 0.5, 'px', LK),
        color: { ar: 'اللون', group: 'look' },
        head: { ar: 'الرأس', ui: 'chips', items: ['مفتوح', 'مصمت', 'بدون'], group: 'look' },
        headSize: S('حجم الرأس', 2, 200, 0.5, 'px', A(LK, { vis: function (p) { return p.head !== 'none'; } })),
        dashed: { ar: 'متقطع', group: 'look' },
        round: { ar: 'أطراف دائرية', group: 'look' },
        tailDot: { ar: 'نقطة البداية', group: 'look' },
        mode: MODE, easing: EASING,
        duration: S('مدة الرسم', 0.05, 5, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Hand-drawn', 'مرسوم باليد'], p: { bend: 40, wobble: 4, thickness: 6, head: 'open', easing: 'inout' } },
        { n: ['Straight & bold', 'مستقيم عريض'], p: { bend: 0, wobble: 0, thickness: 12, head: 'filled', headSize: 40, easing: 'expo' } },
        { n: ['Dashed path', 'مسار متقطع'], p: { bend: -60, dashed: true, thickness: 5, tailDot: true, head: 'open' } },
        { n: ['Big swoop', 'قوس كبير'], p: { length: 700, bend: 90, thickness: 8, angle: 0, duration: 1.2 } }
      ]
    },
    markAround: {
      sec: 'gen.annot', need: 'layers', preview: 'markAround',
      icon: '<ellipse cx="12" cy="12" rx="9" ry="6"/><path d="M8.5 12h7" opacity=".6"/>',
      name: ['Mark Around', 'تحديد بالقلم'],
      kw: ['circle mark highlight underline strike cross box hand drawn annotate emphasize scribble pen marker', 'دائرة تحديد تظليل خط تحت شطب علامة خطأ مربع مرسوم باليد قلم تأكيد'],
      desc: ['Draws a hand-made circle, box, underline, strike-through or cross round the selected layer, as if marked with a pen. It follows the layer (3D too) and its size.',
        'يرسم دائرة أو مربع أو خط تحت أو شطب أو علامة × حول الطبقة المحددة كأنها انرسمت بالقلم، ويتبع الطبقة وحجمها (حتى الـ3D).'],
      c: {
        style: { ar: 'الشكل', ui: 'chips', items: ['دائرة', 'مربع', 'خط تحت', 'شطب', 'علامة ×'] },
        color: { ar: 'اللون', group: 'look' },
        thickness: S('السماكة', 0.5, 40, 0.5, 'px', LK),
        padding: S('الهامش', -100, 300, 1, 'px'),
        overshoot: S('تجاوز البداية', 0, 60, 1, '%', A(LK, { vis: function (p) { return p.style === 'circle' || p.style === 'box' || !p.style; } })),
        wobble: S('ارتجاف اليد', 0, 30, 0.5, 'px', LK),
        boil: { ar: 'ارتجاف متحرك (رسوم يدوية)', group: 'look' },
        mode: MODE, easing: EASING,
        duration: S('مدة الرسم', 0.05, 5, 0.05, 's', T),
        start: START
      },
      presets: [
        { n: ['Red circle', 'دائرة حمراء'], p: { style: 'circle', color: '#f43f5e', thickness: 6, wobble: 4 } },
        { n: ['Highlighter underline', 'خط تحت أصفر'], p: { style: 'underline', color: '#facc15', thickness: 10, wobble: 2 } },
        { n: ['Wrong!', 'خطأ!'], p: { style: 'cross', color: '#ef4444', thickness: 8, padding: 10, easing: 'expo' } },
        { n: ['Sketchy box', 'مربع رسم'], p: { style: 'box', color: '#a78bfa', wobble: 6, boil: true } }
      ]
    },
    callout: {
      sec: 'gen.annot', need: 'none', preview: 'callout',
      icon: '<circle cx="5" cy="18" r="2" fill="currentColor" stroke="none"/><path d="M5 18 10 9h10"/><path d="M11 6h8" opacity=".6"/>',
      name: ['Callout', 'تعليق توضيحي'],
      kw: ['callout label leader line pointer dot annotation tag feature info hotspot', 'تعليق توضيحي تسمية خط مؤشر نقطة شرح ميزة معلومة'],
      desc: ['A pulsing dot on a point, a leader line that draws out to a shelf, and a label that rises onto it. The shelf grows to fit the label.',
        'نقطة نابضة على مكان معين، وخط يرسم نفسه لين رف أفقي، وعنوان يطلع فوقه. والرف يتمدد على قد النص.'],
      c: {
        direction: { ar: 'الاتجاه', ui: 'chips', items: ['أعلى يمين', 'أعلى يسار', 'أسفل يمين', 'أسفل يسار'] },
        rise: S('الارتفاع', 0, 1500, 1, 'px'),
        run: S('الميل الأفقي', 0, 1500, 1, 'px'),
        shelf: S('طول الرف (أقل شيء)', 0, 2000, 1, 'px'),
        dot: S('حجم النقطة', 0, 120, 0.5, 'px', LK),
        pulse: { ar: 'نبض حول النقطة', group: 'look' },
        color: { ar: 'اللون', group: 'look' },
        thickness: S('سماكة الخط', 0.5, 30, 0.5, 'px', LK),
        labelSize: S('حجم النص', 6, 300, 1, 'px', LK),
        easing: EASING,
        duration: S('المدة', 0.1, 5, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Feature tag', 'تعريف ميزة'], p: { direction: 'ur', rise: 140, run: 90, color: '#f0abfc', pulse: true } },
        { n: ['Low left', 'أسفل يسار'], p: { direction: 'dl', rise: 120, run: 120, color: '#22d3ee' } },
        { n: ['Long & thin', 'طويل ورفيع'], p: { rise: 260, run: 40, thickness: 1.5, dot: 10, labelSize: 28 } },
        { n: ['Bold', 'عريض'], p: { thickness: 6, dot: 26, labelSize: 48, easing: 'back' } }
      ]
    },

    // ---------------------------------------------------------------- shapes
    shapeAnim: {
      sec: 'gen.shapes', need: 'none', preview: 'shapeAnim',
      icon: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
      name: ['Animated Shape', 'شكل متحرك'],
      kw: ['shape star polygon circle square hexagon triangle pop draw spin morph pulse loop', 'شكل نجمة مضلع دائرة مربع سداسي مثلث ظهور رسم دوران تحول نبض تكرار'],
      desc: ['A star, polygon, circle or rounded square that pops in, draws itself, spins in, morphs its points, or pulses and spins in a loop.',
        'نجمة أو مضلع أو دائرة أو مربع بزوايا دائرية، يظهر بقفزة أو يرسم نفسه أو يدخل وهو يدور أو تتحول أضلاعه، أو ينبض ويدور بشكل متكرر.'],
      c: {
        shape: { ar: 'الشكل', ui: 'chips', items: ['مضلع', 'نجمة', 'دائرة', 'مربع'] },
        points: S('عدد الرؤوس', 3, 40, 1, '', { vis: function (p) { return p.shape === 'polygon' || p.shape === 'star' || !p.shape; } }),
        size: S('الحجم', 2, 2000, 1, 'px'),
        inner: S('نصف القطر الداخلي', 5, 100, 1, '%', { vis: function (p) { return p.shape === 'star' || !p.shape; } }),
        roundness: S('الاستدارة', 0, 100, 1, '%', LK),
        fill: { ar: 'تعبئة', group: 'look' },
        fillColor: { ar: 'لون التعبئة', group: 'look', vis: function (p) { return p.fill !== false; } },
        strokeWidth: S('سماكة الحد', 0, 60, 0.5, 'px', LK),
        strokeColor: { ar: 'لون الحد', group: 'look' },
        anim: { ar: 'الحركة', items: ['ظهور بقفزة', 'رسم', 'دخول بدوران', 'تحول الرؤوس', 'نبض متكرر', 'دوران متكرر'], group: 'anim' },
        speed: S('سرعة التكرار', 0, 5, 0.05, 'x', A(AN, { vis: function (p) { return p.anim === 'pulse' || p.anim === 'loop'; } })),
        easing: EASING,
        duration: S('المدة', 0.05, 5, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Star pop', 'نجمة تقفز'], p: { shape: 'star', points: 5, anim: 'pop', easing: 'back', fillColor: '#facc15' } },
        { n: ['Hexagon draw', 'سداسي يرسم'], p: { shape: 'polygon', points: 6, anim: 'draw', strokeWidth: 6, easing: 'inout', duration: 1.2 } },
        { n: ['Badge spin', 'شارة تدور'], p: { shape: 'star', points: 16, inner: 82, roundness: 30, anim: 'loop', speed: 0.3 } },
        { n: ['Morphing', 'تحول'], p: { shape: 'polygon', points: 10, anim: 'morph', easing: 'smooth', duration: 1.5 } }
      ]
    },
    waveLines: {
      sec: 'gen.shapes', need: 'none', preview: 'waveLines',
      icon: '<path d="M2 9c3-4 5-4 8 0s5 4 8 0 3-2 4-2"/><path d="M2 15c3-4 5-4 8 0s5 4 8 0 3-2 4-2" opacity=".55"/>',
      name: ['Wave Lines', 'خطوط موجية'],
      kw: ['wave lines sine flowing stripes audio pulse heartbeat noise squiggle decorative', 'موجة خطوط موجية جيبية متدفقة نبض قلب صوت متعرجة زخرفة'],
      desc: ['Several flowing lines (sine, noise or heartbeat pulses) that draw on and move across the frame, with a colour ramp from the first line to the last.',
        'عدة خطوط متدفقة (موجة جيبية أو عشوائية أو نبضات قلب) ترسم نفسها وتتحرك بعرض الإطار، مع تدرج لوني من أول خط لآخر خط.'],
      c: {
        style: { ar: 'النوع', ui: 'chips', items: ['جيبية', 'عشوائية', 'نبض'] },
        lines: S('عدد الخطوط', 1, 6, 1, ''),
        width: S('العرض', 20, 4000, 1, 'px'),
        amplitude: S('الارتفاع', 0, 600, 1, 'px'),
        wavelength: S('طول الموجة', 10, 3000, 1, 'px'),
        spacing: S('المسافة بين الخطوط', 0, 300, 0.5, 'px', { vis: function (p) { return Number(p.lines) > 1; } }),
        phase: S('إزاحة كل خط', 0, 100, 1, '%', { vis: function (p) { return Number(p.lines) > 1; } }),
        taper: { ar: 'تلاشي الأطراف', group: 'look' },
        thickness: S('السماكة', 0.5, 40, 0.5, 'px', LK),
        color1: { ar: 'اللون الأول', group: 'look' }, color2: { ar: 'اللون الأخير', group: 'look' },
        speed: S('السرعة', -5, 5, 0.05, 'x', AN),
        drawOn: S('مدة الرسم', 0, 5, 0.05, 's', T)
      },
      presets: [
        { n: ['Silk', 'حرير'], p: { style: 'sine', lines: 6, spacing: 14, phase: 12, amplitude: 70, thickness: 2, speed: 0.3 } },
        { n: ['Heartbeat', 'نبض القلب'], p: { style: 'pulse', lines: 1, amplitude: 120, wavelength: 600, color1: '#f43f5e', color2: '#f43f5e', thickness: 6, taper: false } },
        { n: ['Noise flow', 'تدفق عشوائي'], p: { style: 'noise', lines: 4, amplitude: 90, wavelength: 300, spacing: 30, speed: 0.6 } },
        { n: ['Neon', 'نيون'], p: { lines: 2, color1: '#22d3ee', color2: '#e879f9', thickness: 8, amplitude: 40, spacing: 40 } }
      ]
    },
    liquidBlob: {
      sec: 'gen.shapes', need: 'none', preview: 'liquidBlob',
      icon: '<path d="M12 3.5c4 0 8 2.5 8 7.5s-3 9-8 9-8.5-3-8.5-7.5S8 3.5 12 3.5z"/>',
      name: ['Liquid Blob', 'فقاعة سائلة'],
      kw: ['blob liquid organic morph wobble fluid shape jelly abstract amoeba', 'فقاعة سائل عضوي تحول اهتزاز شكل مائع جيلي تجريدي'],
      desc: ['An organic shape that wobbles and morphs like liquid, smooth all round, with an optional outline and soft glow.',
        'شكل عضوي يتموج ويتحول مثل السائل وناعم من كل الجهات، مع حد وتوهج ناعم اختياري.'],
      c: {
        size: S('الحجم', 4, 3000, 1, 'px'),
        points: S('عدد النقاط', 4, 16, 1, ''),
        wobble: S('التموج', 0, 80, 1, '%'),
        smooth: S('النعومة', 0, 150, 1, '%', LK),
        fill: { ar: 'تعبئة', group: 'look' },
        fillColor: { ar: 'لون التعبئة', group: 'look', vis: function (p) { return p.fill !== false; } },
        strokeWidth: S('سماكة الحد', 0, 60, 0.5, 'px', LK),
        strokeColor: { ar: 'لون الحد', group: 'look', vis: function (p) { return Number(p.strokeWidth) > 0; } },
        glow: S('التوهج', 0, 100, 1, '%', LK),
        speed: S('السرعة', 0, 5, 0.05, 'x', AN),
        spin: S('الدوران', -180, 180, 1, '°/s', AN),
        seed: S('التوزيع العشوائي', 1, 100, 1, '', AN)
      },
      presets: [
        { n: ['Lava', 'حمم'], p: { fillColor: '#f97316', glow: 60, wobble: 30, speed: 0.3 } },
        { n: ['Jelly', 'جيلي'], p: { fillColor: '#a855f7', wobble: 18, speed: 1, points: 6 } },
        { n: ['Outline only', 'حد فقط'], p: { fill: false, strokeWidth: 4, strokeColor: '#f0abfc', glow: 40 } },
        { n: ['Calm', 'هادئ'], p: { wobble: 10, speed: 0.2, points: 10, glow: 15 } }
      ]
    }
  });
})();
