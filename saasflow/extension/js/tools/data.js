/* SaaSFlow panel - data: charts (Bar, Donut / Pie, Line) and infographics (Gauge, Steps, Pictogram); 3D: objects
 * (Cube, Point Cloud) and scene (3D Stage, Perspective Grid). Every number is a live slider on the layer. */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S, EASE_AR = TL.EASE_AR;
  var T = { group: 'timing' }, LK = { group: 'look' }, AN = { group: 'anim' };
  function A(o, more) { var r = {}, k; for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } } for (k in more) { if (more.hasOwnProperty(k)) { r[k] = more[k]; } } return r; }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  var EASING = { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' };
  var DELAY = S('التأخير قبل البدء', 0, 60, 0.05, 's', A(T, { hint: ['Seconds after the layer starts (it starts at the playhead).', 'ثوانٍ بعد بداية الطبقة (والطبقة تبدأ من مؤشر الوقت).'] }));
  var UNIT = { ar: 'الوحدة', ui: 'chips', items: ['بدون', '%', '$', 'k', 'M'], group: 'look' };
  var DECIMALS = { ar: 'الخانات العشرية', group: 'look' };
  // value i of a list, shown while the count (p[countKey], default d) reaches it
  function values(n, countKey, d, label) {
    var o = {}, i;
    for (i = 1; i <= n; i++) {
      (function (k) { o['v' + k] = { ar: label + ' ' + k, vis: function (p) { return num(p[countKey], d) >= k; } }; })(i);
    }
    return o;
  }
  function merge(a, b) { return A(a, b); }

  SF.tools.add({
    // ---------------------------------------------------------------- charts
    barChart: {
      sec: 'data.charts', need: 'none', preview: 'barChart',
      icon: '<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="7" rx=".8"/><rect x="10.5" y="6" width="3" height="12" rx=".8"/><rect x="15.5" y="9" width="3" height="9" rx=".8"/>',
      name: ['Bar Chart', 'مخطط أعمدة'],
      kw: ['bar chart column graph data statistics infographic grow values histogram horizontal vertical numbers count up', 'مخطط أعمدة رسم بياني بيانات إحصائيات إنفوجرافيك قيم أرقام نمو أفقي عمودي عداد'],
      desc: ['Up to eight bars that grow one after another, with labels that count up to each value. Every value is a slider on the layer, so you can type, keyframe or link it.',
        'حتى ثمانية أعمدة تنمو واحد ورا الثاني، وفوق كل عمود رقم يعد لين يوصل قيمته. كل قيمة شريط تحكم على الطبقة، تقدر تكتبها أو تحط لها كيفريمات أو تربطها.'],
      c: merge({
        bars: { ar: 'عدد الأعمدة' }
      }, merge(values(8, 'bars', 5, 'القيمة'), {
        max: { ar: 'أعلى قيمة (0 = تلقائي)' },
        orient: { ar: 'الاتجاه', ui: 'chips', items: ['عمودي', 'أفقي'] },
        width: { ar: 'العرض', group: 'look' }, height: { ar: 'الارتفاع', group: 'look' },
        gap: { ar: 'المسافة بين الأعمدة', group: 'look' },
        roundness: { ar: 'استدارة الحواف', group: 'look' },
        color1: { ar: 'اللون 1', group: 'look' }, color2: { ar: 'اللون 2', group: 'look' },
        track: { ar: 'مسار خلف العمود', group: 'look' },
        trackColor: { ar: 'لون المسار', group: 'look', vis: function (p) { return !!p.track; } },
        gridLines: { ar: 'خطوط الشبكة', group: 'look' }, gridColor: { ar: 'لون الشبكة', group: 'look' },
        baseline: { ar: 'خط القاعدة', group: 'look' },
        labels: { ar: 'أرقام القيم', group: 'look' },
        labelSize: { ar: 'حجم الأرقام', group: 'look', vis: function (p) { return p.labels !== false; } },
        decimals: A(DECIMALS, { vis: function (p) { return p.labels !== false; } }),
        unit: A(UNIT, { vis: function (p) { return p.labels !== false; } }),
        easing: EASING,
        duration: S('مدة نمو العمود', 0.05, 5, 0.05, 's', T),
        stagger: S('الفاصل بين الأعمدة', 0, 2, 0.01, 's', T),
        start: DELAY
      })),
      presets: [
        { n: ['Revenue growth', 'نمو الإيرادات'], p: { bars: 6, v1: 12, v2: 19, v3: 27, v4: 41, v5: 58, v6: 80, unit: 'k', color1: '#7c3aed', color2: '#22d3ee' } },
        { n: ['Horizontal ranking', 'ترتيب أفقي'], p: { orient: 'h', bars: 5, v1: 92, v2: 78, v3: 64, v4: 51, v5: 37, unit: 'pct', height: 420, gap: 40, roundness: 30 } },
        { n: ['Pill bars on track', 'أعمدة كبسولة مع مسار'], p: { track: true, roundness: 200, gap: 45, gridLines: 0, easing: 'expo' } },
        { n: ['Fast cascade', 'تتابع سريع'], p: { bars: 8, duration: 0.5, stagger: 0.05, easing: 'back', gridLines: 3 } }
      ]
    },
    donutChart: {
      sec: 'data.charts', need: 'none', preview: 'donutChart',
      icon: '<circle cx="12" cy="12" r="8" opacity=".35"/><path d="M12 4a8 8 0 0 1 7.6 10.5"/><path d="M19.6 14.5A8 8 0 0 1 8 19"/>',
      name: ['Donut / Pie Chart', 'مخطط دائري'],
      kw: ['donut doughnut pie chart ring share percentage slices segments data infographic progress', 'دونات دائري كعكة فطيرة مخطط حلقة نسبة مئوية شرائح أجزاء بيانات إنفوجرافيك'],
      desc: ['Up to six slices of a ring or a pie that sweep in together, one by one or pop. Gaps between slices, round ends, a track and a centre label that counts up.',
        'حتى ست شرائح في حلقة أو دائرة كاملة، ترسم نفسها مع بعض أو وحدة وحدة أو تنبثق. مع فراغات بين الشرائح وأطراف دائرية ومسار ورقم في الوسط يعد.'],
      c: merge({
        slices: { ar: 'عدد الشرائح' }
      }, merge(values(6, 'slices', 4, 'القيمة'), {
        style: { ar: 'الشكل', ui: 'chips', items: ['حلقة', 'دائرة كاملة'] },
        size: { ar: 'الحجم', group: 'look' },
        thickness: { ar: 'سماكة الحلقة', group: 'look', vis: function (p) { return p.style !== 'pie'; } },
        gap: { ar: 'الفراغ بين الشرائح', group: 'look' },
        rotation: { ar: 'زاوية البداية', group: 'look' },
        c1: { ar: 'لون 1', group: 'look' },
        c2: { ar: 'لون 2', group: 'look', vis: function (p) { return num(p.slices, 4) >= 2; } },
        c3: { ar: 'لون 3', group: 'look', vis: function (p) { return num(p.slices, 4) >= 3; } },
        c4: { ar: 'لون 4', group: 'look', vis: function (p) { return num(p.slices, 4) >= 4; } },
        c5: { ar: 'لون 5', group: 'look', vis: function (p) { return num(p.slices, 4) >= 5; } },
        c6: { ar: 'لون 6', group: 'look', vis: function (p) { return num(p.slices, 4) >= 6; } },
        round: { ar: 'أطراف دائرية', group: 'look' },
        track: { ar: 'المسار', group: 'look' },
        trackColor: { ar: 'لون المسار', group: 'look', vis: function (p) { return p.track !== false; } },
        center: { ar: 'رقم الوسط', ui: 'chips', items: ['بدون', 'نسبة الأولى', 'المجموع'], group: 'look' },
        labelSize: { ar: 'حجم الرقم', group: 'look', vis: function (p) { return p.center !== 'none'; } },
        decimals: A(DECIMALS, { vis: function (p) { return p.center !== 'none'; } }),
        unit: A(UNIT, { vis: function (p) { return p.center !== 'none'; } }),
        grow: { ar: 'الحركة', ui: 'chips', items: ['رسم دائري', 'وحدة وحدة', 'انبثاق'], group: 'timing' },
        easing: EASING,
        duration: S('المدة', 0.05, 6, 0.05, 's', T),
        start: DELAY
      })),
      presets: [
        { n: ['Market share', 'حصة السوق'], p: { slices: 4, center: 'first', unit: 'pct', gap: 2, round: false } },
        { n: ['Pie, one by one', 'دائرة وحدة وحدة'], p: { style: 'pie', slices: 5, grow: 'seq', gap: 1, center: 'none', track: false } },
        { n: ['Rounded rings', 'حلقة بأطراف دائرية'], p: { slices: 3, thickness: 40, round: true, gap: 8, center: 'total' } },
        { n: ['Pop in', 'انبثاق'], p: { grow: 'pop', easing: 'back', duration: 1, slices: 6 } }
      ]
    },
    lineChart: {
      sec: 'data.charts', need: 'none', preview: 'lineChart',
      icon: '<path d="M4 20h16" opacity=".5"/><path d="M4 16 9 11l4 3 7-8"/><circle cx="9" cy="11" r="1.2" fill="currentColor" stroke="none"/><circle cx="13" cy="14" r="1.2" fill="currentColor" stroke="none"/>',
      name: ['Line Chart', 'مخطط خطي'],
      kw: ['line chart graph trend curve area stock growth data points plot analytics smooth', 'مخطط خطي رسم بياني اتجاه منحنى مساحة أسهم نمو نقاط بيانات تحليلات ناعم'],
      desc: ['A line that draws itself through up to ten values, smooth or straight, with a glowing head, dots that pop as it passes and a filled area underneath.',
        'خط يرسم نفسه عبر حتى عشر قيم، ناعم أو مستقيم، رأسه يلمع والنقاط تنبثق لما يمر عليها، وتحته مساحة ملونة.'],
      c: merge({
        points: { ar: 'عدد النقاط' }
      }, merge(values(10, 'points', 7, 'القيمة'), {
        min: { ar: 'أقل قيمة' }, max: { ar: 'أعلى قيمة (0 = تلقائي)' },
        width: { ar: 'العرض', group: 'look' }, height: { ar: 'الارتفاع', group: 'look' },
        smooth: { ar: 'منحنى ناعم', group: 'look' },
        thickness: { ar: 'سماكة الخط', group: 'look' },
        color: { ar: 'لون الخط', group: 'look' },
        area: { ar: 'تعبئة تحت الخط', group: 'look' },
        areaColor: { ar: 'لون التعبئة', group: 'look', vis: function (p) { return p.area !== false; } },
        areaOpacity: { ar: 'شفافية التعبئة', group: 'look', vis: function (p) { return p.area !== false; } },
        dots: { ar: 'نقاط القيم', group: 'look' },
        dotSize: { ar: 'حجم النقطة', group: 'look', vis: function (p) { return p.dots !== false; } },
        dotColor: { ar: 'لون النقطة', group: 'look', vis: function (p) { return p.dots !== false; } },
        gridLines: { ar: 'خطوط الشبكة', group: 'look' }, gridColor: { ar: 'لون الشبكة', group: 'look' },
        easing: EASING,
        duration: S('مدة الرسم', 0.05, 8, 0.05, 's', T),
        start: DELAY
      })),
      presets: [
        { n: ['Growth trend', 'اتجاه نمو'], p: { points: 7, smooth: true, area: true, color: '#c084fc' } },
        { n: ['Stock ticker', 'مؤشر أسهم'], p: { points: 10, v1: 50, v2: 62, v3: 48, v4: 71, v5: 66, v6: 83, v7: 59, v8: 77, v9: 90, v10: 86, smooth: false, dots: false, color: '#22c55e', areaColor: '#22c55e', areaOpacity: 18 } },
        { n: ['Clean line', 'خط بسيط'], p: { area: false, gridLines: 0, thickness: 8, dotSize: 18 } },
        { n: ['Slow reveal', 'كشف بطيء'], p: { duration: 3, easing: 'linear', area: true, areaOpacity: 50 } }
      ]
    },

    // ---------------------------------------------------------------- infographics
    gauge: {
      sec: 'data.info', need: 'none', preview: 'gauge',
      icon: '<path d="M4.5 16a8 8 0 1 1 15 0"/><path d="M12 14 15.5 8.5"/><circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none"/>',
      name: ['Gauge', 'عداد قياس'],
      kw: ['gauge meter speedometer dial needle progress kpi score value rating arc', 'عداد قياس مؤشر سرعة إبرة تقدم مؤشر أداء نتيجة قيمة تقييم قوس'],
      desc: ['A dial that fills to a value with a swinging needle, tick marks and a number that counts up. The colour can run from green to red with the value.',
        'عداد يمتلئ لين قيمة معينة وإبرته تتحرك، مع علامات تدريج ورقم يعد. واللون يقدر يتغير من الأخضر للأحمر حسب القيمة.'],
      c: {
        value: { ar: 'القيمة' }, min: { ar: 'أقل قيمة' }, max: { ar: 'أعلى قيمة' },
        arc: { ar: 'زاوية القوس', group: 'look' },
        size: { ar: 'الحجم', group: 'look' }, thickness: { ar: 'السماكة', group: 'look' },
        colorMode: { ar: 'لون التعبئة', ui: 'chips', items: ['حسب القيمة', 'لون واحد'], group: 'look' },
        lowColor: { ar: 'لون القيمة المنخفضة', group: 'look' },
        midColor: { ar: 'لون القيمة المتوسطة', group: 'look', vis: function (p) { return p.colorMode !== 'single'; } },
        highColor: { ar: 'لون القيمة العالية', group: 'look', vis: function (p) { return p.colorMode !== 'single'; } },
        trackColor: { ar: 'لون المسار', group: 'look' },
        round: { ar: 'أطراف دائرية', group: 'look' },
        ticks: { ar: 'علامات التدريج', group: 'look' },
        tickColor: { ar: 'لون العلامات', group: 'look', vis: function (p) { return num(p.ticks, 10) > 0; } },
        needle: { ar: 'الإبرة', group: 'look' },
        needleColor: { ar: 'لون الإبرة', group: 'look', vis: function (p) { return p.needle !== false; } },
        label: { ar: 'رقم القيمة', group: 'look' },
        labelSize: { ar: 'حجم الرقم', group: 'look', vis: function (p) { return p.label !== false; } },
        decimals: A(DECIMALS, { vis: function (p) { return p.label !== false; } }),
        unit: A(UNIT, { vis: function (p) { return p.label !== false; } }),
        easing: EASING,
        duration: S('المدة', 0.05, 6, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Speedometer', 'عداد سرعة'], p: { value: 82, arc: 240, ticks: 12, colorMode: 'value', needle: true } },
        { n: ['Score ring', 'حلقة نتيجة'], p: { value: 92, arc: 360, ticks: 0, needle: false, colorMode: 'single', lowColor: '#a855f7', unit: 'pct', thickness: 26 } },
        { n: ['Half dial', 'نصف دائرة'], p: { arc: 180, value: 45, ticks: 8, thickness: 46 } },
        { n: ['Danger zone', 'منطقة الخطر'], p: { value: 94, colorMode: 'value', easing: 'elastic', duration: 2 } }
      ]
    },
    steps: {
      sec: 'data.info', need: 'none', preview: 'steps',
      icon: '<path d="M6 12h12" opacity=".5"/><circle cx="5" cy="12" r="2.4"/><circle cx="12" cy="12" r="2.4"/><circle cx="19" cy="12" r="2.4" opacity=".5"/><path d="m3.9 12 .8.8 1.4-1.6"/>',
      name: ['Steps / Progress', 'خطوات التقدم'],
      kw: ['steps progress stepper timeline milestones process checklist stages onboarding wizard', 'خطوات تقدم مراحل خط زمني إنجازات عملية قائمة تحقق تسجيل معالج'],
      desc: ['A row of step circles joined by a line that fills from one to the next, ticking each step off with a check, and a ring pulsing on the step that comes next.',
        'صف دوائر خطوات يربطها خط يمتلئ من وحدة للثانية، وكل خطوة تخلص يطلع عليها علامة صح، والخطوة الجاية حولها حلقة تنبض.'],
      c: {
        steps: { ar: 'عدد الخطوات' },
        active: { ar: 'الخطوات المكتملة' },
        orient: { ar: 'الاتجاه', ui: 'chips', items: ['أفقي', 'عمودي'] },
        length: { ar: 'الطول', group: 'look' },
        node: { ar: 'حجم الدائرة', group: 'look' },
        line: { ar: 'سماكة الخط', group: 'look' },
        doneColor: { ar: 'لون المكتمل', group: 'look' },
        todoColor: { ar: 'لون غير المكتمل', group: 'look' },
        mark: { ar: 'العلامة', ui: 'chips', items: ['صح', 'نقطة', 'بدون'], group: 'look' },
        markColor: { ar: 'لون العلامة', group: 'look', vis: function (p) { return p.mark !== 'none'; } },
        pulse: { ar: 'نبض الخطوة التالية', group: 'look' },
        stepTime: S('زمن كل خطوة', 0.05, 5, 0.05, 's', T),
        easing: EASING,
        start: DELAY
      },
      presets: [
        { n: ['Onboarding', 'خطوات التسجيل'], p: { steps: 4, active: 2, mark: 'check' } },
        { n: ['Roadmap', 'خارطة طريق'], p: { steps: 6, active: 6, stepTime: 0.4, mark: 'dot', pulse: false } },
        { n: ['Vertical checklist', 'قائمة عمودية'], p: { orient: 'v', steps: 5, active: 3, length: 700 } },
        { n: ['Big & bold', 'كبير وواضح'], p: { node: 90, line: 12, steps: 3, active: 2, doneColor: '#22c55e' } }
      ]
    },
    pictogram: {
      sec: 'data.info', need: 'none', preview: 'pictogram',
      icon: '<circle cx="6" cy="7" r="1.6"/><path d="M4 13.5c0-2 4-2 4 0"/><circle cx="12" cy="7" r="1.6"/><path d="M10 13.5c0-2 4-2 4 0"/><circle cx="18" cy="7" r="1.6" opacity=".4"/><path d="M16 13.5c0-2 4-2 4 0" opacity=".4"/><path d="M4 18h16" opacity=".5"/>',
      name: ['Pictogram', 'مخطط أيقونات'],
      kw: ['pictogram isotype icon chart people percentage population waffle grid dots survey', 'مخطط أيقونات أشخاص نسبة مئوية سكان شبكة نقاط استبيان إحصائية'],
      desc: ['A grid of people, dots or squares that light up one by one to a percentage: "64 out of 100" in a glance. Rows, columns, size and direction are all yours.',
        'شبكة أشخاص أو نقاط أو مربعات تتلون وحدة وحدة لين نسبة معينة، مثل "64 من كل 100" بنظرة وحدة. تتحكم بالصفوف والأعمدة والحجم والاتجاه.'],
      c: {
        columns: { ar: 'الأعمدة' }, rows: { ar: 'الصفوف' },
        highlight: { ar: 'النسبة الملونة' },
        icon: { ar: 'الأيقونة', ui: 'chips', items: ['شخص', 'نقطة', 'مربع'], group: 'look' },
        size: { ar: 'حجم الأيقونة', group: 'look' }, spacing: { ar: 'المسافة', group: 'look' },
        onColor: { ar: 'لون الملون', group: 'look' }, offColor: { ar: 'لون الباقي', group: 'look' },
        direction: { ar: 'الاتجاه', ui: 'chips', items: ['من اليسار', 'من اليمين'], group: 'timing' },
        easing: EASING,
        duration: S('المدة', 0.05, 8, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['7 in 10 people', '7 من كل 10'], p: { columns: 10, rows: 1, highlight: 70, size: 70, spacing: 24 } },
        { n: ['Waffle 100', 'شبكة 100'], p: { columns: 10, rows: 10, icon: 'square', size: 30, spacing: 8, highlight: 38 } },
        { n: ['Dots, right to left', 'نقاط من اليمين'], p: { icon: 'dot', direction: 'rtl', columns: 12, rows: 4, highlight: 55 } },
        { n: ['Crowd', 'حشد'], p: { columns: 20, rows: 6, size: 26, spacing: 10, highlight: 23 } }
      ]
    },

    // ---------------------------------------------------------------- 3D objects
    cube3d: {
      sec: '3d.objects', need: 'none', preview: 'cube3d',
      icon: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9" opacity=".6"/>',
      name: ['3D Cube', 'مكعب ثلاثي الأبعاد'],
      kw: ['3d cube box object solid spin tumble rotate shaded faces edges isometric', 'مكعب صندوق مجسم ثلاثي الأبعاد دوران تقليب ظل أوجه حواف'],
      desc: ['A real 3D cube of six shape layers on a null, shaded by which way each face looks. It spins, tumbles or wobbles, works with AE cameras and lights, and pops in.',
        'مكعب 3D حقيقي من ست طبقات أشكال على Null، وكل وجه يتظلل حسب اتجاهه. يدور أو يتقلب أو يتمايل، ويشتغل مع كاميرات وإضاءة الأفتر، وينبثق عند الظهور.'],
      c: {
        size: { ar: 'الحجم' },
        color: { ar: 'لون الأوجه', group: 'look' },
        opacity: { ar: 'شفافية الأوجه', group: 'look' },
        edge: { ar: 'سماكة الحواف', group: 'look' },
        edgeColor: { ar: 'لون الحواف', group: 'look', vis: function (p) { return num(p.edge, 3) > 0; } },
        roundness: { ar: 'استدارة الزوايا', group: 'look' },
        shading: { ar: 'التظليل', group: 'look' },
        spin: { ar: 'الدوران', ui: 'chips', items: ['بدون', 'دوران', 'تقليب', 'تمايل'], group: 'anim' },
        speed: S('السرعة', -360, 360, 1, '°/s', A(AN, { vis: function (p) { return p.spin !== 'none'; } })),
        tiltX: { ar: 'الميلان X', group: 'anim' }, tiltY: { ar: 'الميلان Y', group: 'anim' },
        popIn: { ar: 'انبثاق عند الظهور', group: 'timing' },
        easing: A(EASING, { vis: function (p) { return p.popIn !== false; } }),
        duration: S('مدة الانبثاق', 0.05, 5, 0.05, 's', A(T, { vis: function (p) { return p.popIn !== false; } })),
        start: DELAY
      },
      presets: [
        { n: ['Glass cube', 'مكعب زجاجي'], p: { opacity: 35, edge: 4, edgeColor: '#f0abfc', shading: 30, spin: 'tumble', speed: 25 } },
        { n: ['Solid turntable', 'منصة دوارة'], p: { opacity: 100, edge: 0, shading: 70, spin: 'y', speed: 40, tiltX: -15, tiltY: 0 } },
        { n: ['Wireframe', 'هيكل سلكي'], p: { opacity: 0, edge: 5, edgeColor: '#22d3ee', spin: 'tumble', speed: 20 } },
        { n: ['Rounded toy', 'لعبة مستديرة'], p: { roundness: 30, color: '#f59e0b', edge: 0, shading: 50, spin: 'wobble', speed: 60 } }
      ]
    },
    pointCloud: {
      sec: '3d.objects', need: 'none', preview: 'pointCloud',
      icon: '<circle cx="12" cy="12" r="8" opacity=".3"/><g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="1.2"/><circle cx="7" cy="9" r="1"/><circle cx="17" cy="9" r="1.4"/><circle cx="9" cy="15" r="1.3"/><circle cx="15.5" cy="15.5" r=".9"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r=".8"/></g>',
      name: ['Point Cloud', 'سحابة نقاط'],
      kw: ['point cloud particles sphere globe helix dna torus wave ring 3d dots data network', 'سحابة نقاط جسيمات كرة كرة أرضية حلزون dna حلقة موجة نقاط ثلاثية الأبعاد شبكة'],
      desc: ['Up to 80 dots arranged as a sphere, helix, torus, wave or ring, turning in perspective: near dots get bigger, brighter and lighter in colour, far ones fade.',
        'حتى 80 نقطة مرتبة على شكل كرة أو حلزون أو حلقة دونات أو موجة أو دائرة، تدور بمنظور: القريبة أكبر وأوضح ولونها أفتح، والبعيدة تبهت.'],
      c: {
        form: { ar: 'الشكل', ui: 'chips', items: ['كرة', 'حلزون', 'حلقة دونات', 'موجة', 'دائرة'] },
        points: { ar: 'عدد النقاط' },
        size: { ar: 'الحجم' },
        dotSize: { ar: 'حجم النقطة', group: 'look' },
        nearColor: { ar: 'لون القريب', group: 'look' }, farColor: { ar: 'لون البعيد', group: 'look' },
        perspective: { ar: 'قوة المنظور', group: 'look' },
        depthFade: { ar: 'خفوت البعيد', group: 'look' },
        spin: S('سرعة الدوران', -360, 360, 1, '°/s', AN),
        tilt: { ar: 'الميلان', group: 'anim' },
        popIn: { ar: 'ظهور النقاط تدريجياً', group: 'timing' },
        duration: S('مدة الظهور', 0.05, 5, 0.05, 's', A(T, { vis: function (p) { return p.popIn !== false; } })),
        start: DELAY
      },
      presets: [
        { n: ['Data globe', 'كرة بيانات'], p: { form: 'sphere', points: 80, dotSize: 8, spin: 20, tilt: 15 } },
        { n: ['DNA helix', 'حلزون DNA'], p: { form: 'helix', points: 60, size: 520, spin: 60, tilt: 0, nearColor: '#22d3ee', farColor: '#7c3aed' } },
        { n: ['Wave field', 'حقل موجي'], p: { form: 'wave', points: 64, size: 700, spin: 10, tilt: 55, dotSize: 9 } },
        { n: ['Orbit ring', 'حلقة مدار'], p: { form: 'ring', points: 36, tilt: 65, spin: 45, dotSize: 14 } }
      ]
    },

    // ---------------------------------------------------------------- 3D scene
    stage3d: {
      sec: '3d.scene', need: 'none', preview: 'stage3d',
      icon: '<path d="M3 17 9 13h6l6 4z"/><path d="M12 3v3M7 5l1.5 2M17 5l-1.5 2" opacity=".7"/><rect x="10" y="8.5" width="4" height="5" rx=".6"/>',
      name: ['3D Stage', 'مسرح ثلاثي الأبعاد'],
      kw: ['3d stage floor light shadow ambient scene set studio product showcase spotlight cast shadows', 'مسرح ثلاثي الأبعاد أرضية إضاءة ظل محيطة مشهد استوديو عرض منتج بقعة ضوء'],
      desc: ['A lit 3D set in one click: a floor that fades out at its edges, a key light that casts real shadows and a soft ambient light. Selected layers turn 3D and cast shadows onto it.',
        'مسرح 3D مضاء بضغطة: أرضية تتلاشى أطرافها، وضوء رئيسي يرمي ظلال حقيقية، وضوء محيطي ناعم. والطبقات المحددة تتحول 3D وترمي ظلها على الأرضية.'],
      c: {
        floorColor: { ar: 'لون الأرضية', group: 'look' },
        floorSize: { ar: 'حجم الأرضية', group: 'look' },
        floorOffset: { ar: 'ارتفاع الأرضية' },
        floorFade: { ar: 'تلاشي الأطراف', group: 'look' },
        lightColor: { ar: 'لون الضوء' },
        intensity: { ar: 'قوة الضوء' },
        angle: { ar: 'زاوية الضوء' },
        height: { ar: 'ارتفاع الضوء' },
        distance: { ar: 'بعد الضوء' },
        shadow: { ar: 'غمق الظل', group: 'look' },
        softness: { ar: 'نعومة الظل', group: 'look' },
        ambient: { ar: 'الضوء المحيطي', group: 'look' },
        ambientColor: { ar: 'لون الضوء المحيطي', group: 'look' }
      },
      presets: [
        { n: ['Product studio', 'استوديو منتج'], p: { floorColor: '#1b1230', intensity: 120, shadow: 55, softness: 80, ambient: 35 } },
        { n: ['Hard noon', 'شمس الظهر'], p: { lightColor: '#ffffff', angle: 0, height: 2000, distance: 200, shadow: 80, softness: 10, ambient: 20 } },
        { n: ['Sunset side light', 'ضوء غروب جانبي'], p: { lightColor: '#ffb070', angle: -80, height: 400, distance: 1400, softness: 120, ambientColor: '#7c3aed', ambient: 40 } },
        { n: ['Moody', 'غامق'], p: { floorColor: '#0b0614', intensity: 90, shadow: 90, ambient: 10, floorFade: 85 } }
      ]
    },
    perspectiveGrid: {
      sec: '3d.scene', need: 'none', preview: 'perspectiveGrid',
      icon: '<path d="M2 20 9 9h6l7 11z"/><path d="M12 9v11M7.5 12.5h9M5 16h14M9.5 9 6 20M14.5 9 18 20" opacity=".6"/>',
      name: ['Perspective Grid', 'شبكة منظور'],
      kw: ['perspective grid retro synthwave 80s floor 3d infinite scroll vaporwave neon tron horizon', 'شبكة منظور ريترو ثمانينات أرضية ثلاثية الأبعاد لا نهائية تمرير نيون أفق'],
      desc: ['A glowing 3D floor grid that runs off to the horizon and scrolls towards the camera forever. A true 3D layer, so it moves right with any AE camera.',
        'شبكة أرضية 3D مضيئة تمتد للأفق وتتحرك باتجاه الكاميرا بلا نهاية. طبقة 3D حقيقية فتتحرك صح مع أي كاميرا في الأفتر.'],
      c: {
        color: { ar: 'اللون', group: 'look' },
        spacing: { ar: 'المسافة بين الخطوط' },
        extent: { ar: 'امتداد الشبكة' },
        lineWidth: { ar: 'سماكة الخط', group: 'look' },
        floorHeight: { ar: 'ارتفاع الأرضية' },
        speed: S('سرعة التمرير', -3000, 3000, 1, 'px/s', AN),
        farFade: { ar: 'تلاشي البعيد', group: 'look' },
        glow: { ar: 'التوهج', group: 'look' }
      },
      presets: [
        { n: ['Synthwave', 'سينث ويف'], p: { color: '#e879f9', spacing: 140, speed: 260, glow: 60 } },
        { n: ['Cyber blue', 'أزرق سايبر'], p: { color: '#22d3ee', spacing: 100, speed: 400, lineWidth: 3, glow: 50 } },
        { n: ['Still floor', 'أرضية ثابتة'], p: { speed: 0, glow: 15, color: '#a78bfa', farFade: 95 } },
        { n: ['Fast run', 'جري سريع'], p: { speed: 1200, spacing: 180, lineWidth: 6 } }
      ]
    }
  });
})();
