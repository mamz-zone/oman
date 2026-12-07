/* SaaSFlow panel - UI controls (Toggle, Progress, Slider), feedback (Toast, Loader, Status Icon) and bursts
 * (Line Burst, Confetti, Sparkles): shape-layer generators made on the selected layer, or in the middle of
 * the comp when nothing is selected */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S, EASE_AR = TL.EASE_AR;
  var T = { group: 'timing' }, LK = { group: 'look' }, AN = { group: 'anim' };
  function A(o, more) { var r = {}, k; for (k in o) { if (o.hasOwnProperty(k)) { r[k] = o[k]; } } for (k in more) { if (more.hasOwnProperty(k)) { r[k] = more[k]; } } return r; }
  var EASING = { ar: 'التسارع', ui: 'chips', items: EASE_AR, group: 'timing' };
  var DELAY = S('التأخير قبل البدء', 0, 10, 0.05, 's', A(T, { hint: ['Seconds after the layer starts (it starts at the playhead).', 'ثوانٍ بعد بداية الطبقة (والطبقة تبدأ من مؤشر الوقت).'] }));

  SF.tools.add({
    // ---------------------------------------------------------------- UI controls
    uiToggle: {
      sec: 'ui.controls', need: 'none', preview: 'uiToggle',
      icon: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="16.5" cy="12" r="3.2" fill="currentColor" stroke="none"/>',
      name: ['Toggle Switch', 'زر التبديل'],
      kw: ['toggle switch on off ios button settings knob ui app control', 'تبديل مفتاح تشغيل إيقاف زر إعدادات تطبيق واجهة تحكم'],
      desc: ['An app-style switch flips on (or off): the knob slides and stretches, the track changes colour and the control dips as if pressed. It can flip back and forth several times.',
        'مفتاح مثل التطبيقات ينقلب تشغيل (أو إيقاف): الزر ينزلق ويتمدد، ولون المسار يتغير، والمفتاح ينضغط كأنه انضغط فعلاً. ويمكن يتبدل ذهاباً وإياباً عدة مرات.'],
      c: {
        state: { ar: 'التبديل', ui: 'chips', items: ['إيقاف ← تشغيل', 'تشغيل ← إيقاف'] },
        width: S('العرض', 40, 800, 1, 'px'),
        onColor: { ar: 'لون التشغيل', group: 'look' },
        offColor: { ar: 'لون الإيقاف', group: 'look' },
        knobColor: { ar: 'لون الزر', group: 'look' },
        stretch: S('تمدد الزر', 0, 100, 1, '%', AN),
        press: S('عمق الضغطة', 0, 30, 0.5, '%', AN),
        toggles: S('عدد التبديلات', 1, 12, 1, '', AN),
        every: S('كل', 0.1, 10, 0.05, 's', A(T, { vis: function (p) { return Number(p.toggles) > 1; } })),
        easing: EASING,
        duration: S('سرعة الحركة', 0.05, 2, 0.01, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['iOS', 'آيفون'], p: { onColor: '#34c759', offColor: '#3a3a3c', stretch: 30, easing: 'smooth', duration: 0.3 } },
        { n: ['Brand bounce', 'ارتداد بنفسجي'], p: { onColor: '#7c3aed', offColor: '#3b3450', stretch: 45, easing: 'back', duration: 0.4 } },
        { n: ['Dark mode flip', 'تبديل الوضع الليلي'], p: { onColor: '#0f172a', offColor: '#fbbf24', knobColor: '#f8fafc', easing: 'expo' } },
        { n: ['Blinking demo', 'تبديل متكرر'], p: { toggles: 4, every: 0.8, easing: 'back', duration: 0.3 } }
      ]
    },
    uiProgress: {
      sec: 'ui.controls', need: 'none', preview: 'uiProgress',
      icon: '<rect x="2.5" y="10" width="19" height="4.5" rx="2.2"/><rect x="2.5" y="10" width="11" height="4.5" rx="2.2" fill="currentColor" stroke="none"/><path d="M17 6.5h3" opacity=".6"/>',
      name: ['Progress Bar', 'شريط التقدم'],
      kw: ['progress bar loading percent ring circle segments upload download meter fill', 'تقدم شريط تحميل نسبة مئوية دائرة حلقة أجزاء رفع تنزيل امتلاء'],
      desc: ['A bar, ring or row of segments fills from one percentage to another, its colour shifting as it goes, with a live percent label (its own text layer) that rides along.',
        'شريط أو حلقة أو صف أجزاء يمتلئ من نسبة إلى أخرى ويتغير لونه أثناء الامتلاء، مع رقم نسبة مئوية حي (طبقة نص مستقلة) يتحرك معه.'],
      c: {
        style: { ar: 'الشكل', ui: 'chips', items: ['شريط', 'حلقة', 'أجزاء'] },
        from: S('من', 0, 100, 1, '%'),
        to: S('إلى', 0, 100, 1, '%'),
        size: S('الطول / القطر', 20, 2000, 1, 'px'),
        thickness: S('السماكة', 1, 200, 0.5, 'px'),
        segments: S('عدد الأجزاء', 2, 40, 1, '', { vis: function (p) { return p.style === 'seg'; } }),
        segGap: S('المسافة بين الأجزاء', 0, 60, 0.5, 'px', { vis: function (p) { return p.style === 'seg'; } }),
        color: { ar: 'اللون', group: 'look' },
        endColor: { ar: 'لون النهاية', group: 'look' },
        trackColor: { ar: 'لون المسار', group: 'look' },
        trackOpacity: S('شفافية المسار', 0, 100, 1, '%', LK),
        round: { ar: 'أطراف دائرية', group: 'look' },
        label: 'رقم النسبة المئوية',
        easing: EASING,
        duration: S('المدة', 0.1, 30, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Loading bar', 'شريط تحميل'], p: { style: 'bar', from: 0, to: 100, size: 640, thickness: 16, easing: 'inout', duration: 2.5 } },
        { n: ['Ring 75%', 'حلقة 75%'], p: { style: 'ring', from: 0, to: 75, size: 220, thickness: 18, easing: 'expo', duration: 1.6 } },
        { n: ['Battery', 'بطارية'], p: { style: 'seg', from: 0, to: 80, segments: 8, segGap: 10, thickness: 40, size: 420, round: false, color: '#22c55e', endColor: '#86efac' } },
        { n: ['Thin line', 'خط رفيع'], p: { style: 'bar', thickness: 4, size: 900, label: false, trackOpacity: 40, easing: 'smooth' } }
      ]
    },
    uiSlider: {
      sec: 'ui.controls', need: 'none', preview: 'uiSlider',
      icon: '<path d="M3 12h18" opacity=".5"/><path d="M3 12h10"/><circle cx="13.5" cy="12" r="3.2" fill="currentColor" stroke="none"/><rect x="10" y="3" width="7" height="4.5" rx="1.5" opacity=".7"/>',
      name: ['Slider', 'شريط التمرير'],
      kw: ['slider range value knob drag volume brightness price ui control bubble ticks', 'منزلق شريط قيمة سحب صوت سطوع سعر واجهة فقاعة علامات'],
      desc: ['A slider knob is dragged from one value to another: the fill follows, the knob swells with a halo while it moves and a bubble above it shows the value (its own text layer).',
        'زر المنزلق ينسحب من قيمة إلى قيمة: التعبئة تتبعه، والزر يكبر وحوله هالة أثناء الحركة، وفوقه فقاعة تعرض القيمة (طبقة نص مستقلة).'],
      c: {
        from: S('من', 0, 100, 0.1, ''),
        to: S('إلى', 0, 100, 0.1, ''),
        width: S('العرض', 40, 2000, 1, 'px'),
        thickness: S('سماكة المسار', 1, 60, 0.5, 'px'),
        knob: S('حجم الزر', 4, 200, 0.5, 'px'),
        color: { ar: 'لون التعبئة', group: 'look' },
        trackColor: { ar: 'لون المسار', group: 'look' },
        knobColor: { ar: 'لون الزر', group: 'look' },
        ticks: S('العلامات', 0, 20, 1, '', LK),
        halo: { ar: 'هالة أثناء السحب', group: 'look' },
        bubble: 'فقاعة القيمة',
        decimals: S('الخانات العشرية', 0, 2, 1, '', { vis: function (p) { return p.bubble !== false; } }),
        easing: EASING,
        duration: S('المدة', 0.05, 20, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Volume up', 'رفع الصوت'], p: { from: 20, to: 85, easing: 'inout', duration: 1.2 } },
        { n: ['Snap back', 'رجوع بارتداد'], p: { from: 80, to: 30, easing: 'back', duration: 0.7 } },
        { n: ['Price range', 'نطاق سعر'], p: { from: 10, to: 60, ticks: 5, width: 700, knob: 36, easing: 'expo' } },
        { n: ['Minimal', 'بسيط'], p: { thickness: 4, knob: 22, bubble: false, halo: false } }
      ]
    },

    // ---------------------------------------------------------------- feedback
    uiToast: {
      sec: 'ui.feedback', need: 'none', preview: 'uiToast',
      icon: '<rect x="2.5" y="7" width="19" height="10" rx="3"/><circle cx="7.5" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M11.5 12h6.5" opacity=".7"/>',
      name: ['Toast Notification', 'إشعار منبثق'],
      kw: ['toast notification alert snackbar message saved success error warning info popup banner', 'إشعار تنبيه رسالة منبثقة تم الحفظ نجاح خطأ تحذير معلومة لافتة'],
      desc: ['A notification card slides in, holds while a timer line runs down, then slides away. The icon draws itself (check, i, ! or cross) and the card grows to fit your message, which is its own text layer: edit it like any text.',
        'بطاقة إشعار تنزلق للداخل، وتبقى بينما خط المؤقت ينقص، ثم تنزلق للخارج. الأيقونة ترسم نفسها (صح، معلومة، تحذير أو خطأ) والبطاقة تتمدد حسب رسالتك، والرسالة طبقة نص مستقلة: عدّلها مثل أي نص.'],
      c: {
        type: { ar: 'النوع', ui: 'chips', items: ['نجاح', 'معلومة', 'تحذير', 'خطأ'] },
        from: { ar: 'يدخل من', ui: 'chips', items: ['الأعلى', 'الأسفل', 'اليمين', 'اليسار', 'تكبير'], group: 'anim' },
        autoColor: { ar: 'لون حسب النوع', group: 'look' },
        accent: { ar: 'لون مميز', group: 'look', vis: function (p) { return p.autoColor === false; } },
        card: { ar: 'لون البطاقة', group: 'look' },
        textColor: { ar: 'لون النص', group: 'look' },
        cardOpacity: S('شفافية البطاقة', 0, 100, 1, '%', LK),
        border: S('الإطار', 0, 10, 0.5, 'px', LK),
        minWidth: S('أقل عرض', 120, 1600, 1, 'px'),
        roundness: S('استدارة الزوايا', 0, 44, 0.5, 'px', LK),
        distance: S('مسافة الانزلاق', 0, 1200, 1, 'px', AN),
        timer: 'خط المؤقت',
        hold: S('مدة البقاء', 0, 20, 0.05, 's', T),
        easing: EASING,
        duration: S('مدة الدخول والخروج', 0.05, 3, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Saved', 'تم الحفظ'], p: { type: 'success', from: 'top', easing: 'back', hold: 2.5 } },
        { n: ['Error shake-in', 'خطأ'], p: { type: 'error', from: 'right', easing: 'elastic', duration: 0.7, hold: 3 } },
        { n: ['Light card', 'بطاقة فاتحة'], p: { type: 'info', card: '#ffffff', textColor: '#1c1628', cardOpacity: 100, border: 0, from: 'bottom', easing: 'expo' } },
        { n: ['Pop', 'ظهور بالتكبير'], p: { type: 'warning', from: 'scale', easing: 'back', duration: 0.4, timer: false } }
      ]
    },
    uiLoader: {
      sec: 'ui.feedback', need: 'none', preview: 'uiLoader',
      icon: '<path d="M12 3a9 9 0 1 1-8.5 6"/><path d="M12 3a9 9 0 0 0-8.5 6" opacity=".3"/>',
      name: ['Loader', 'مؤشر التحميل'],
      kw: ['loader spinner loading wait ring dots bars equalizer pulse busy activity', 'تحميل دوار انتظار حلقة نقاط أعمدة نبض مشغول'],
      desc: ['A looping loading indicator: a spinning ring whose arc grows and shrinks, bouncing dots, equalizer bars or a pulse. It fades in and out with its layer.',
        'مؤشر تحميل متكرر: حلقة تدور ويطول قوسها ويقصر، أو نقاط تقفز، أو أعمدة مثل المعادل الصوتي، أو نبض. ويظهر ويختفي بنعومة مع طبقته.'],
      c: {
        style: { ar: 'الشكل', ui: 'chips', items: ['حلقة', 'نقاط', 'أعمدة', 'نبض'] },
        size: S('الحجم', 8, 800, 1, 'px'),
        thickness: S('السماكة', 1, 80, 0.5, 'px', { vis: function (p) { return p.style === 'ring' || p.style === 'pulse' || !p.style; } }),
        color: { ar: 'اللون', group: 'look' },
        color2: { ar: 'اللون الثاني', group: 'look' },
        trackOpacity: S('شفافية المسار', 0, 100, 1, '%', A(LK, { vis: function (p) { return p.style === 'ring' || !p.style; } })),
        count: S('العدد', 2, 8, 1, '', { vis: function (p) { return p.style === 'dots' || p.style === 'bars'; } }),
        speed: S('السرعة', 0.05, 5, 0.05, '×', AN),
        fade: S('ظهور واختفاء', 0, 2, 0.05, 's', T)
      },
      presets: [
        { n: ['Spinner', 'دوار'], p: { style: 'ring', size: 96, thickness: 9 } },
        { n: ['Typing dots', 'نقاط الكتابة'], p: { style: 'dots', count: 3, size: 90, color: '#ffffff', color2: '#a855f7' } },
        { n: ['Equalizer', 'معادل صوتي'], p: { style: 'bars', count: 5, size: 110, speed: 1.4 } },
        { n: ['Radar pulse', 'نبض رادار'], p: { style: 'pulse', size: 220, thickness: 4, speed: 0.7 } }
      ]
    },
    uiStatus: {
      sec: 'ui.feedback', need: 'none', preview: 'uiStatus',
      icon: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.3l3 3 6-6.3"/>',
      name: ['Status Icon', 'أيقونة الحالة'],
      kw: ['success check mark done error cross fail warning info status icon animated tick confirm', 'نجاح صح علامة تم خطأ فشل تحذير معلومة حالة أيقونة متحركة تأكيد'],
      desc: ['An animated status icon: the circle draws round, fills, the check (cross, ! or i) draws itself and the icon pops with a small burst of rays.',
        'أيقونة حالة متحركة: الدائرة ترسم نفسها ثم تمتلئ، والعلامة (صح أو خطأ أو ! أو i) ترسم نفسها، والأيقونة تنبض مع انفجار خطوط صغير.'],
      c: {
        type: { ar: 'النوع', ui: 'chips', items: ['نجاح', 'خطأ', 'تحذير', 'معلومة'] },
        look: { ar: 'المظهر', ui: 'chips', items: ['معبأ', 'إطار فقط', 'ناعم'], group: 'look' },
        autoColor: { ar: 'لون حسب النوع', group: 'look' },
        color: { ar: 'اللون', group: 'look', vis: function (p) { return p.autoColor === false; } },
        size: S('الحجم', 16, 1000, 1, 'px'),
        thickness: S('السماكة', 1, 60, 0.5, 'px', LK),
        burst: 'انفجار خطوط',
        easing: EASING,
        duration: S('المدة', 0.1, 5, 0.05, 's', T),
        start: DELAY
      },
      presets: [
        { n: ['Payment done', 'تم الدفع'], p: { type: 'success', look: 'filled', burst: true, easing: 'back' } },
        { n: ['Failed', 'فشل'], p: { type: 'error', look: 'outline', burst: false, easing: 'elastic' } },
        { n: ['Soft warning', 'تحذير ناعم'], p: { type: 'warning', look: 'soft', burst: false } },
        { n: ['Brand check', 'صح بنفسجي'], p: { type: 'success', autoColor: false, color: '#7c3aed', look: 'filled', size: 220 } }
      ]
    },

    // ---------------------------------------------------------------- bursts
    lineBurst: {
      sec: 'gen.bursts', need: 'none', preview: 'lineBurst',
      icon: '<path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M18.7 5.3l-2.8 2.8M8.1 15.9l-2.8 2.8"/>',
      name: ['Line Burst', 'انفجار خطوط'],
      kw: ['burst rays lines radial explosion pop sparkle click accent impact starburst', 'انفجار أشعة خطوط دائري فرقعة لمعة نقرة تأثير نجمة'],
      desc: ['Rays shoot out from a centre at the playhead and vanish, the tail chasing the head; short rays in a second colour can sit between the long ones. Great on clicks, likes and big numbers.',
        'أشعة تنطلق من مركز عند مؤشر الوقت ثم تختفي والذيل يلحق الرأس، ويمكن إضافة أشعة قصيرة بلون ثاني بين الأشعة الطويلة. ممتاز مع النقرات والإعجابات والأرقام الكبيرة.'],
      c: {
        lines: S('عدد الأشعة', 2, 48, 1, ''),
        radius: S('نصف القطر الداخلي', 0, 800, 1, 'px'),
        length: S('الطول', 2, 1000, 1, 'px'),
        travel: S('مسافة الانطلاق', 0, 800, 1, 'px', AN),
        thickness: S('السماكة', 0.5, 60, 0.5, 'px', LK),
        color: { ar: 'اللون', group: 'look' },
        alternate: { ar: 'أشعة قصيرة بينها', group: 'look' },
        color2: { ar: 'لون الأشعة القصيرة', group: 'look', vis: function (p) { return p.alternate !== false; } },
        round: { ar: 'أطراف دائرية', group: 'look' },
        rotation: S('الدوران', -180, 180, 1, '°', LK),
        duration: S('المدة', 0.1, 5, 0.05, 's', T)
      },
      presets: [
        { n: ['Click pop', 'فرقعة نقرة'], p: { lines: 8, radius: 30, length: 40, travel: 30, thickness: 5, duration: 0.45, alternate: false } },
        { n: ['Big win', 'فوز كبير'], p: { lines: 16, radius: 120, length: 200, travel: 140, thickness: 10, duration: 0.8 } },
        { n: ['Sparkle', 'لمعة'], p: { lines: 4, radius: 10, length: 60, travel: 20, thickness: 4, rotation: 45, alternate: true, duration: 0.5 } },
        { n: ['Comic', 'كوميك'], p: { lines: 24, radius: 90, length: 140, travel: 0, thickness: 3, round: false, color: '#fde047', color2: '#ffffff', duration: 0.6 } }
      ]
    },
    confetti: {
      sec: 'gen.bursts', need: 'none', preview: 'confetti',
      icon: '<rect x="4" y="5" width="3" height="5" rx=".6" transform="rotate(-20 5.5 7.5)"/><circle cx="15" cy="6" r="1.6"/><rect x="11" y="13" width="2.4" height="6" rx=".6" transform="rotate(25 12 16)"/><rect x="17" y="12" width="3.4" height="2.6" rx=".6"/><circle cx="6.5" cy="17" r="1.4"/>',
      name: ['Confetti', 'قصاصات الاحتفال'],
      kw: ['confetti celebration party pop explode rain cannons paper ribbons win congrats launch', 'قصاصات احتفال حفلة فرقعة انفجار مطر مدافع ورق أشرطة فوز مبروك إطلاق'],
      desc: ['Real confetti physics: pieces fired up from a point, exploding every way, raining down or shot from two corner cannons, slowed by the air, falling with gravity, spinning and fluttering in four colours.',
        'فيزياء قصاصات حقيقية: قطع تنطلق للأعلى من نقطة، أو تنفجر بكل الاتجاهات، أو تمطر من الأعلى، أو تنطلق من مدفعين في الزاويتين، وتتباطأ بمقاومة الهواء وتسقط بالجاذبية وهي تدور وترفرف بأربعة ألوان.'],
      c: {
        style: { ar: 'النوع', ui: 'chips', items: ['للأعلى', 'انفجار', 'مطر', 'مدفعان'] },
        pieces: S('عدد القطع', 1, 50, 1, ''),
        power: S('قوة الإطلاق', 0, 6000, 10, 'px/s', AN),
        spread: S('زاوية الانتشار', 0, 360, 1, '°', AN),
        gravity: S('الجاذبية', 0, 8000, 10, 'px/s²', AN),
        drag: S('مقاومة الهواء', 0, 6, 0.05, '', AN),
        size: S('حجم القطعة', 2, 120, 0.5, 'px', LK),
        shapes: { ar: 'الأشكال', ui: 'chips', items: ['مختلطة', 'مستطيلات', 'دوائر', 'أشرطة'], group: 'look' },
        spin: S('الدوران', 0, 8, 0.05, 'لفة/ث', AN),
        flutter: { ar: 'رفرفة', group: 'anim' },
        color1: { ar: 'اللون 1', group: 'look' },
        color2: { ar: 'اللون 2', group: 'look' },
        color3: { ar: 'اللون 3', group: 'look' },
        color4: { ar: 'اللون 4', group: 'look' },
        fade: 'تلاشي في النهاية',
        seed: S('البذرة العشوائية', 1, 100, 1, '', AN),
        duration: S('المدة', 0.2, 10, 0.05, 's', T)
      },
      presets: [
        { n: ['Party pop', 'فرقعة حفلة'], p: { style: 'up', pieces: 40, power: 2200, spread: 70 } },
        { n: ['Explosion', 'انفجار'], p: { style: 'explode', pieces: 50, power: 1600, drag: 2.5, gravity: 1200 } },
        { n: ['Celebration rain', 'مطر احتفال'], p: { style: 'rain', pieces: 50, gravity: 1800, duration: 4, shapes: 'ribbon' } },
        { n: ['Cannons', 'مدافع'], p: { style: 'cannons', pieces: 50, power: 2600, spread: 40, duration: 3 } }
      ]
    },
    sparkles: {
      sec: 'gen.bursts', need: 'none', preview: 'sparkles',
      icon: '<path d="M9 3l1.6 4.4L15 9l-4.4 1.6L9 15l-1.6-4.4L3 9l4.4-1.6z"/><path d="M17.5 13l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" opacity=".7"/>',
      name: ['Sparkles', 'لمعات'],
      kw: ['sparkles stars twinkle shine glitter magic glow new premium highlight', 'لمعات نجوم وميض لمعان بريق سحر توهج جديد مميز إبراز'],
      desc: ['Star sparkles twinkle at random over an area (the selected layer, or the middle of the comp), with a soft glow; they can float up, or flash once as a burst.',
        'لمعات على شكل نجوم تومض عشوائياً فوق مساحة (الطبقة المحددة أو منتصف الكومب) مع توهج ناعم، ويمكن تطفو للأعلى أو تومض مرة واحدة كانفجار.'],
      c: {
        count: S('العدد', 1, 30, 1, ''),
        areaW: S('عرض المساحة', 0, 3000, 1, 'px'),
        areaH: S('ارتفاع المساحة', 0, 3000, 1, 'px'),
        size: S('الحجم', 2, 300, 0.5, 'px', LK),
        points: S('عدد الأطراف', 3, 8, 1, '', LK),
        sharp: S('الحدّة', 0, 100, 1, '%', LK),
        color: { ar: 'اللون', group: 'look' },
        accent: { ar: 'اللون المميز', group: 'look' },
        mode: { ar: 'الوضع', ui: 'chips', items: ['وميض متكرر', 'انفجار مرة واحدة'], group: 'anim' },
        speed: S('سرعة الوميض', 0.05, 6, 0.05, '×', AN),
        drift: S('الطفو للأعلى', 0, 300, 1, 'px/s', AN),
        glow: S('التوهج', 0, 100, 1, '%', LK),
        seed: S('البذرة العشوائية', 1, 100, 1, '', AN)
      },
      presets: [
        { n: ['Magic', 'سحري'], p: { count: 16, size: 28, color: '#ffffff', accent: '#f0abfc', glow: 60, drift: 20 } },
        { n: ['Gold shine', 'لمعة ذهبية'], p: { count: 10, size: 34, color: '#fde68a', accent: '#fbbf24', glow: 70, points: 4 } },
        { n: ['New badge', 'شارة جديد'], p: { count: 6, areaW: 260, areaH: 120, size: 22, mode: 'burst', glow: 40 } },
        { n: ['Starfield', 'سماء نجوم'], p: { count: 30, areaW: 1920, areaH: 1080, size: 10, points: 5, sharp: 60, speed: 0.6, glow: 30 } }
      ]
    }
  });
})();
