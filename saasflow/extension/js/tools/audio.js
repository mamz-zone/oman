/* SaaSFlow panel - Audio catalogue (2.0): the sound library (built-in sounds and your own folder, with search, real
 * waves and playback), the sound designer, After Effects' audio effects set up from here with ready presets, and the
 * rigs that move layers with the sound. The previews (js/preview/pv-audio.js) play what each tool will sound like. */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S;
  var is = function (k, v) { return function (p) { return p[k] === v; }; };
  var isnt = function (k, v) { return function (p) { return p[k] !== v; }; };
  var NOTE_AR = ['1/4', '1/8', '1/8 منقوطة', '1/16', 'ثلاثية', '1/2', 'مازورة كاملة'];
  var DRY = 'الصوت الأصلي', WET = 'صوت التأثير';
  var DRIVE = { ar: 'يحرّك', ui: 'chips', items: ['الحجم', 'الشفافية', 'القفز', 'الدوران', 'الاهتزاز'] };
  var SOUND = { ar: 'الصوت', hint: ['None = the sound of the comp is found for you.', 'بدون = يُختار صوت التركيبة تلقائيًا.'] };
  var PLACE = {
    at: { ar: 'مكان الإضافة', ui: 'chips', items: ['عند مؤشر الوقت', 'بداية الطبقات المحددة', 'عند كل علامة'] },
    level: 'مستوى الصوت',
    offset: { ar: 'تقديم أو تأخير', hint: ['Moves the sound a little earlier or later, so a whoosh peaks right on the cut.', 'يقدّم الصوت أو يؤخره قليلًا، لتكون ذروة الصوت على القطع تمامًا.'] }
  };
  function ps(en, ar, p) { return { n: [en, ar], p: p }; }

  // the Sound Designer's own settings (panel only: the sound is made here and saved as a WAV)
  var TYPES = [['whoosh', 'Whoosh', 'ووش'], ['swoosh', 'Swoosh', 'سووش'], ['riser', 'Riser', 'تصاعد'], ['downer', 'Down Sweep', 'هبوط'], ['impact', 'Impact', 'ارتطام'],
    ['hit', 'Cinematic Hit', 'ضربة سينمائية'], ['sub', 'Sub Drop', 'هبوط عميق'], ['thump', 'Thump', 'دقة'], ['click', 'Click', 'نقرة'], ['tap', 'Tap', 'لمسة'],
    ['tick', 'Tick', 'تكة'], ['pop', 'Pop', 'فرقعة'], ['bubble', 'Bubbles', 'فقاعات'], ['swipe', 'Swipe', 'سحب'], ['shutter', 'Shutter', 'غالق'],
    ['typing', 'Typing', 'كتابة'], ['scribble', 'Scribble', 'خربشة'], ['chime', 'Chime', 'رنين'], ['ding', 'Ding', 'دينغ'], ['notify', 'Notification', 'إشعار'],
    ['success', 'Success', 'نجاح'], ['error', 'Error', 'خطأ'], ['sparkle', 'Sparkle', 'لمعان'], ['glitch', 'Glitch', 'تشويش'], ['laser', 'Laser', 'ليزر']];
  var DES = [
    { id: 'kind', type: 'dd', label: ['Sound', 'نوع الصوت'], def: 'whoosh', items: TYPES, vis: function () { return false; } },
    { id: 'len', type: 'sl', label: ['Length', 'المدة'], def: 1.1, min: 0.03, max: 8, step: 0.01, unit: 's', group: 'sound' },
    { id: 'pitch', type: 'sl', label: ['Pitch', 'حدّة الصوت'], def: 0, min: -24, max: 24, step: 1, unit: 'st', group: 'sound',
      hint: ['Semitones up or down.', 'بأنصاف النغمات، للأعلى أو للأسفل.'] },
    { id: 'bright', type: 'sl', label: ['Brightness', 'السطوع'], def: 50, min: 0, max: 100, step: 1, unit: '%', group: 'sound' },
    { id: 'punch', type: 'sl', label: ['Punch', 'القوة'], def: 40, min: 0, max: 100, step: 1, unit: '%', group: 'sound' },
    { id: 'tail', type: 'sl', label: ['Tail', 'الصدى'], def: 30, min: 0, max: 100, step: 1, unit: '%', group: 'sound' },
    { id: 'seed', type: 'sl', label: ['Variation', 'التنويع'], def: 1, min: 1, max: 999, step: 1, unit: '', group: 'sound',
      hint: ['Same settings, a different take.', 'نفس الإعدادات بنسخة مختلفة.'] }
  ];

  SF.tools.add({
    // ---------------------------------------------------------------- library
    soundLibrary: {
      sec: 'audio.library', need: 'comp', preview: 'audio', action: true, widget: 'sounds', runLabel: ['Add to Comp', 'أضف إلى التركيبة'],
      icon: '<path d="M4 9v6M8 6v12M12 9v6M16 4v16M20 8v8"/>',
      name: ['Sound Library', 'مكتبة الأصوات'],
      kw: ['sound effects sfx library whoosh impact click pop transition search folder import preview', 'مؤثرات صوتية مكتبة اصوات ووش ارتطام نقرة فرقعة انتقال بحث مجلد استيراد معاينة'],
      desc: ['Original sound effects that come with SaaSFlow, or your own folder: search, listen with real waves, and add the sound at the playhead, at the start of the selected layers or on each of their markers.',
        'مؤثرات صوتية أصلية تأتي مع SaaSFlow، أو مجلدك الخاص: ابحث واستمع مع موجات حقيقية، وأضف الصوت عند مؤشر الوقت أو بداية الطبقات المحددة أو عند كل علامة فيها.'],
      c: PLACE,
      prepare: function (api) { return SF.sndLib.payload(api); }
    },
    soundDesigner: {
      sec: 'audio.library', need: 'comp', preview: 'audio', action: true, widget: 'designer', runLabel: ['Save & Add', 'احفظ وأضف'],
      icon: '<path d="M3 12h3l2-6 4 12 3-9 2 3h4"/><circle cx="19" cy="6" r="1.6" opacity=".6"/>',
      name: ['Sound Designer', 'مصمم الأصوات'],
      kw: ['sound designer generate make whoosh riser impact click pop synth custom sfx', 'مصمم اصوات توليد صنع ووش تصاعد ارتطام نقرة فرقعة مؤثر خاص'],
      desc: ['Make your own sound effect: choose a kind, shape its length, pitch, brightness, punch and tail, and hear it as you go. It is saved as a WAV next to your project and added to the comp.',
        'اصنع مؤثرك الصوتي الخاص: اختر النوع وشكّل مدته وحدته وسطوعه وقوته وصداه واستمع له مباشرة. يُحفظ كملف WAV بجانب مشروعك ويُضاف إلى التركيبة.'],
      extras: DES,
      c: PLACE,
      presets: [ps('Soft', 'ناعم', { bright: 25, punch: 20, tail: 40 }), ps('Punchy', 'قوي', { bright: 60, punch: 90, tail: 15 }),
        ps('Bright', 'لامع', { bright: 90, punch: 45, tail: 30 }), ps('Dark', 'داكن', { bright: 10, punch: 50, tail: 50 }),
        ps('Big Room', 'قاعة واسعة', { tail: 90 }), ps('Dry', 'جاف', { tail: 0 })],
      prepare: function (api) { return SF.sndDes.payload(api); }
    },
    toneGen: {
      sec: 'audio.library', need: 'none', preview: 'audio',
      icon: '<path d="M3 12c1.5-5 3-5 4.5 0s3 5 4.5 0 3-5 4.5 0 3 5 4.5 0"/>',
      name: ['Tone & Beep', 'النغمة والصفارة'],
      kw: ['tone beep bleep censor alarm sine test tone generator frequency chord', 'نغمة صفارة صفير رقابة انذار تردد مولد اصوات'],
      desc: ['A tone generator on its own layer: censor bleeps, alarms, countdown beeps and sci-fi hums, with chords, a beep pattern and soft edges.',
        'مولّد نغمات على طبقته الخاصة: صفارة الرقابة والإنذار وصفارات العد التنازلي وطنين الخيال العلمي، مع نغمات متعددة ونمط متقطع وأطراف ناعمة.'],
      extras: [SF.tk.LENGTH(1)],
      c: {
        wave: { ar: 'شكل الموجة', ui: 'chips', items: ['جيبية', 'مثلثية', 'منشارية', 'مربعة'] },
        freq: 'التردد', chord: { ar: 'النغمات', ui: 'chips', items: ['نغمة واحدة', 'خامسة', 'ماجور', 'مينور', 'أوكتافات'] },
        level: 'المستوى', pattern: { ar: 'النمط', items: ['متواصل', 'صفارات'] },
        rate: { ar: 'صفارات في الثانية', vis: is('pattern', 'beep') }, edge: 'نعومة الأطراف'
      },
      presets: [ps('Censor Beep', 'صفارة الرقابة', { wave: 'sine', freq: 1000, chord: 'one', level: 35, pattern: 'hold', edge: 6 }),
        ps('Alarm', 'إنذار', { wave: 'square', freq: 880, chord: 'one', level: 22, pattern: 'beep', rate: 4, edge: 4 }),
        ps('Countdown', 'عد تنازلي', { wave: 'sine', freq: 880, chord: 'oct', level: 30, pattern: 'beep', rate: 1, edge: 10 }),
        ps('Phone Ring', 'رنين الهاتف', { wave: 'sine', freq: 480, chord: 'fifth', level: 28, pattern: 'beep', rate: 2, edge: 15 }),
        ps('Sci-fi Hum', 'طنين خيال علمي', { wave: 'saw', freq: 110, chord: 'minor', level: 18, pattern: 'hold', edge: 60 }),
        ps('Radar', 'رادار', { wave: 'tri', freq: 1500, chord: 'one', level: 25, pattern: 'beep', rate: 8, edge: 2 })]
    },

    // ---------------------------------------------------------------- effects
    audioReverb: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M4 12h2M8 8v8M12 5v14"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" opacity=".55"/>',
      name: ['Reverb', 'الصدى (Reverb)'],
      kw: ['reverb room hall echo space ambience church cave', 'صدى ريفيرب غرفة قاعة فضاء رنين كهف'],
      desc: ['Puts the sound in a room, a hall or a cave. Pick a ready space or shape the time, diffusion, decay and brightness, and hear it before you apply.',
        'يضع الصوت في غرفة أو قاعة أو كهف. اختر مكانًا جاهزًا أو اضبط الزمن والانتشار والتلاشي والسطوع، واسمعه قبل التطبيق.'],
      c: { time: 'زمن الصدى', diffusion: 'الانتشار', decay: 'التلاشي', brightness: 'السطوع', dry: DRY, wet: WET },
      presets: [ps('Studio', 'استوديو', { time: 250, diffusion: 50, decay: 20, brightness: 50, dry: 95, wet: 12 }),
        ps('Small Room', 'غرفة صغيرة', { time: 400, diffusion: 60, decay: 30, brightness: 40, dry: 90, wet: 20 }),
        ps('Bathroom', 'حمّام', { time: 700, diffusion: 40, decay: 60, brightness: 80, dry: 85, wet: 35 }),
        ps('Hall', 'قاعة', { time: 1800, diffusion: 80, decay: 55, brightness: 30, dry: 80, wet: 35 }),
        ps('Stadium', 'ملعب', { time: 3000, diffusion: 70, decay: 65, brightness: 35, dry: 80, wet: 40 }),
        ps('Cave', 'كهف', { time: 4000, diffusion: 30, decay: 80, brightness: 20, dry: 70, wet: 50 }),
        ps('Dream', 'حالم', { time: 4800, diffusion: 95, decay: 85, brightness: 70, dry: 60, wet: 70 })]
    },
    audioEcho: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M4 8v8"/><path d="M9 9.5v5M14 10.5v3M19 11.25v1.5" opacity=".65"/>',
      name: ['Echo', 'التكرار (Echo)'],
      kw: ['echo delay repeat slapback canyon tempo bpm', 'تكرار ايكو ديلاي ارتداد وادي ايقاع'],
      desc: ['Repeats the sound: a quick slapback, a canyon, or echoes locked to the music\'s tempo (1/4, 1/8, dotted...).',
        'يكرر الصوت: ارتداد سريع، أو صدى وادٍ، أو تكرار مضبوط على إيقاع الموسيقى (1/4 و 1/8 والمنقوطة...).'],
      c: {
        sync: { ar: 'التوقيت', items: ['بالمللي ثانية', 'حسب الإيقاع'] },
        time: { ar: 'زمن التأخير', vis: isnt('sync', 'bpm') }, bpm: { ar: 'الإيقاع', vis: is('sync', 'bpm') },
        note: { ar: 'طول النغمة', ui: 'chips', items: NOTE_AR, vis: is('sync', 'bpm') },
        amount: 'مستوى التكرار', feedback: 'عدد التكرارات', dry: DRY, wet: WET
      },
      presets: [ps('Slapback', 'ارتداد قصير', { sync: 'ms', time: 110, amount: 45, feedback: 10, dry: 95, wet: 40 }),
        ps('Canyon', 'وادي', { sync: 'ms', time: 650, amount: 55, feedback: 45, dry: 90, wet: 50 }),
        ps('Space', 'فضائي', { sync: 'ms', time: 900, amount: 60, feedback: 70, dry: 80, wet: 55 }),
        ps('1/8 Tempo', 'إيقاعي 1/8', { sync: 'bpm', bpm: 120, note: 'e', amount: 50, feedback: 40, dry: 90, wet: 45 }),
        ps('Dotted', 'منقوط', { sync: 'bpm', bpm: 120, note: 'ed', amount: 50, feedback: 45, dry: 90, wet: 45 })]
    },
    audioRadio: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<rect x="3" y="8" width="18" height="12" rx="2.5"/><circle cx="15.5" cy="14" r="3"/><path d="M6.5 12h4M6.5 15h4M7 8l8-4" opacity=".7"/>',
      name: ['Radio Voice', 'صوت الراديو والهاتف'],
      kw: ['radio phone telephone walkie talkie megaphone old voice lo-fi band pass', 'راديو هاتف تلفون لاسلكي مكبر صوت قديم'],
      desc: ['Makes a voice sound like it comes through a phone, an old radio, a walkie-talkie or a megaphone.',
        'يجعل الصوت كأنه قادم من هاتف أو راديو قديم أو جهاز لاسلكي أو مكبّر صوت.'],
      c: { low: 'قص الترددات المنخفضة', high: 'قص الترددات العالية', body: 'العمق', bite: 'الحدّة', mix: 'نسبة المزج' },
      presets: [ps('Phone', 'هاتف', { low: 450, high: 3400, body: -20, bite: 25, mix: 100 }),
        ps('Old Radio', 'راديو قديم', { low: 300, high: 4500, body: 10, bite: 40, mix: 100 }),
        ps('Walkie-Talkie', 'لاسلكي', { low: 700, high: 2800, body: -40, bite: 60, mix: 100 }),
        ps('Megaphone', 'مكبّر صوت', { low: 600, high: 5000, body: -10, bite: 80, mix: 100 }),
        ps('Intercom', 'إنتركم', { low: 500, high: 3800, body: -30, bite: 15, mix: 85 })]
    },
    audioMuffle: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M4 12h2M8 9v6M12 10v4"/><path d="M15 6c3 2 3 10 0 12M18 4c4 3 4 13 0 16" opacity=".35"/>',
      name: ['Muffle', 'الكتم (خلف الجدار)'],
      kw: ['muffle muffled underwater next room behind wall low pass filter open close', 'كتم مكتوم تحت الماء الغرفة المجاورة خلف الجدار فلتر'],
      desc: ['The sound behind a wall, under water or outside the club, and it can open up or close down over time (great for transitions).',
        'الصوت خلف جدار أو تحت الماء أو خارج الحفلة، ويمكنه أن ينفتح أو ينغلق تدريجيًا (رائع للانتقالات).'],
      c: {
        cutoff: 'تردد الكتم', bass: 'الباص', room: 'الغرفة',
        move: { ar: 'التغيير', ui: 'chips', items: ['ثابت', 'ينفتح تدريجيًا', 'ينغلق تدريجيًا'] },
        moveTime: { ar: 'مدة التغيير', vis: isnt('move', 'hold') }
      },
      presets: [ps('Next Room', 'الغرفة المجاورة', { cutoff: 400, bass: 30, room: 25, move: 'hold' }),
        ps('Underwater', 'تحت الماء', { cutoff: 220, bass: 60, room: 40, move: 'hold' }),
        ps('Outside the Club', 'خارج الحفلة', { cutoff: 300, bass: 80, room: 15, move: 'hold' }),
        ps('Open Up', 'ينفتح', { cutoff: 300, bass: 20, room: 10, move: 'open', moveTime: 1.5 }),
        ps('Close Down', 'ينغلق', { cutoff: 300, bass: 20, room: 10, move: 'close', moveTime: 1.5 })]
    },
    audioEQ: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M6 4v16M12 4v16M18 4v16" opacity=".4"/><rect x="4" y="13" width="4" height="3" rx="1"/><rect x="10" y="7" width="4" height="3" rx="1"/><rect x="16" y="11" width="4" height="3" rx="1"/>',
      name: ['EQ', 'المعادل الصوتي (EQ)'],
      kw: ['eq equalizer bass treble rumble hiss warm bright podcast voice lo-fi', 'معادل اكولايزر باص حدة دافئ ساطع بودكاست لو فاي'],
      desc: ['Shapes the tone: more or less bass and treble, cut the low rumble and soften harsh highs. Ready voices: podcast, warm, bright, lo-fi.',
        'يشكّل نبرة الصوت: باص وحدّة أكثر أو أقل، قص الهمهمة المنخفضة وتنعيم الحدّة المزعجة. أصوات جاهزة: بودكاست، دافئ، ساطع، لو-فاي.'],
      c: {
        bass: 'الباص', treble: 'الحدّة', rumble: 'قص الهمهمة المنخفضة', rumbleHz: { ar: 'القص تحت', vis: function (p) { return p.rumble !== false; } },
        hiss: 'تنعيم الحدّة العالية', hissHz: { ar: 'التنعيم فوق', vis: function (p) { return !!p.hiss; } }
      },
      presets: [ps('Clean', 'نظيف', { bass: 0, treble: 0, rumble: true, rumbleHz: 80, hiss: false }),
        ps('Podcast Voice', 'صوت بودكاست', { bass: 15, treble: 20, rumble: true, rumbleHz: 90, hiss: false }),
        ps('Warm', 'دافئ', { bass: 35, treble: -15, rumble: true, rumbleHz: 60, hiss: true, hissHz: 10000 }),
        ps('Bright', 'ساطع', { bass: -10, treble: 40, rumble: true, rumbleHz: 100, hiss: false }),
        ps('Bass Boost', 'تعزيز الباص', { bass: 60, treble: 0, rumble: true, rumbleHz: 35, hiss: false }),
        ps('Lo-fi', 'لو-فاي', { bass: -30, treble: -40, rumble: true, rumbleHz: 250, hiss: true, hissHz: 5000 })]
    },
    audioReverse: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M20 12H6"/><path d="M10 7l-5 5 5 5"/><path d="M14 9v6M17 10v4" opacity=".55"/>',
      name: ['Reverse Audio', 'عكس الصوت'],
      kw: ['reverse backwards audio rewind swap channels', 'عكس الصوت للخلف ترجيع تبديل القنوات'],
      desc: ['Plays the sound backwards (a reversed cymbal or whoosh makes a great riser), and can swap left and right.',
        'يشغّل الصوت بالعكس (صوت معكوس يصنع تصاعدًا رائعًا قبل القطع)، ويمكنه تبديل اليمين واليسار.'],
      c: { swap: 'تبديل اليمين واليسار' }
    },
    audioChorus: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/><path d="M3 15c2-4 4-4 6 0s4 4 6 0 4-4 6 0" opacity=".45"/>',
      name: ['Chorus & Flanger', 'الكورس والفلانجر'],
      kw: ['chorus flanger doubler robot jet modulation voices', 'كورس فلانجر مضاعفة روبوت نفاثة تموج اصوات'],
      desc: ['Thickens or bends the sound with moving copies: a wide chorus, a jet flanger, a robot voice or a doubled vocal.',
        'يكثّف الصوت أو يلويه بنسخ متحركة منه: كورس واسع، فلانجر نفاث، صوت روبوت أو صوت مضاعف.'],
      c: { sep: 'المسافة بين الأصوات', voices: 'عدد الأصوات', rate: 'سرعة التموج', depth: 'عمق التموج', phase: 'اختلاف الطور', invert: 'عكس الطور', stereo: 'أصوات ستيريو', dry: DRY, wet: WET },
      presets: [ps('Chorus', 'كورس', { sep: 18, voices: 3, rate: 0.8, depth: 45, phase: 30, invert: false, stereo: true, dry: 70, wet: 50 }),
        ps('Flanger', 'فلانجر', { sep: 2.5, voices: 1, rate: 0.25, depth: 80, phase: 0, invert: true, stereo: true, dry: 60, wet: 60 }),
        ps('Jet', 'نفاثة', { sep: 1.5, voices: 1, rate: 0.12, depth: 95, phase: 0, invert: true, stereo: true, dry: 50, wet: 70 }),
        ps('Robot', 'روبوت', { sep: 6, voices: 4, rate: 6, depth: 20, phase: 50, invert: false, stereo: false, dry: 40, wet: 80 }),
        ps('Doubler', 'مضاعفة الصوت', { sep: 30, voices: 2, rate: 0.3, depth: 15, phase: 50, invert: false, stereo: true, dry: 80, wet: 45 })]
    },
    audioTremolo: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M3 12h1.5M6 8v8M9 10v4M12 7v10M15 10v4M18 8v8M20.5 12H22"/>',
      name: ['Tremolo & Vibrato', 'الترعيد والاهتزاز'],
      kw: ['tremolo vibrato wobble helicopter gate chop modulator tempo', 'ترعيد فيبراتو تذبذب مروحية تقطيع ايقاع'],
      desc: ['Makes the volume or the pitch wobble: a tremolo, a helicopter, a vibrato, or a rhythmic chop locked to the tempo.',
        'يجعل مستوى الصوت أو حدّته تتذبذب: ترعيد، صوت مروحية، فيبراتو، أو تقطيع إيقاعي مضبوط على الإيقاع.'],
      c: {
        shape: { ar: 'شكل الموجة', items: ['جيبية', 'مثلثية'] }, sync: { ar: 'التوقيت', items: ['هيرتز', 'حسب الإيقاع'] },
        rate: { ar: 'السرعة', vis: isnt('sync', 'bpm') }, bpm: { ar: 'الإيقاع', vis: is('sync', 'bpm') },
        note: { ar: 'طول النغمة', ui: 'chips', items: NOTE_AR, vis: is('sync', 'bpm') },
        amp: 'تذبذب المستوى', pitch: 'تذبذب الحدّة'
      },
      presets: [ps('Wobble', 'تذبذب', { shape: 'sine', sync: 'hz', rate: 6, amp: 70, pitch: 0 }),
        ps('Helicopter', 'مروحية', { shape: 'tri', sync: 'hz', rate: 14, amp: 95, pitch: 0 }),
        ps('Vibrato', 'فيبراتو', { shape: 'sine', sync: 'hz', rate: 5.5, amp: 0, pitch: 35 }),
        ps('Chop 1/16', 'تقطيع 1/16', { shape: 'tri', sync: 'bpm', bpm: 120, note: 's', amp: 100, pitch: 0 }),
        ps('Warble', 'تموّج', { shape: 'sine', sync: 'hz', rate: 2, amp: 40, pitch: 25 })]
    },
    audioFade: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<path d="M3 19L9 7h6l6 12"/><path d="M3 19h18" opacity=".4"/>',
      name: ['Audio Fade', 'تلاشي الصوت'],
      kw: ['fade in fade out audio volume intro outro dip', 'ظهور تدريجي اختفاء تدريجي فيد صوت مقدمة خاتمة'],
      desc: ['Fades the sound in and out from the layer\'s edges and follows them when you trim. Five curves, and a depth for dips that don\'t go silent.',
        'يُظهر الصوت ويُخفيه تدريجيًا من أطراف الطبقة ويتبعها عند القص. خمسة منحنيات، وعمق للانخفاض دون أن يصمت تمامًا.'],
      c: { fin: 'الظهور التدريجي', fout: 'الاختفاء التدريجي', curve: { ar: 'المنحنى', ui: 'chips', items: ['قوة متساوية', 'خطي', 'بداية بطيئة', 'بداية سريعة', 'منحنى S'] }, depth: 'العمق' },
      presets: [ps('Soft', 'ناعم', { fin: 1, fout: 1.5, curve: 'power', depth: 100 }), ps('Quick', 'سريع', { fin: 0.15, fout: 0.3, curve: 'power', depth: 100 }),
        ps('Intro', 'مقدمة', { fin: 3, fout: 0.5, curve: 'slow', depth: 100 }), ps('Outro', 'خاتمة', { fin: 0.2, fout: 4, curve: 's', depth: 100 }),
        ps('Dip', 'انخفاض', { fin: 0.5, fout: 0.5, curve: 'power', depth: 70 })]
    },
    audioCrossfade: {
      sec: 'audio.fx', need: 'audio', preview: 'audio', action: true, runLabel: ['Crossfade', 'ادمج بتلاشٍ متداخل'],
      icon: '<path d="M3 7l18 10M3 17L21 7"/>',
      name: ['Crossfade', 'التلاشي المتداخل'],
      kw: ['crossfade cross fade blend transition music sounds overlap', 'تلاشي متداخل دمج انتقال موسيقى اصوات تداخل'],
      desc: ['Blends the selected sounds into each other where they overlap, or slides them together to make the overlap first.',
        'يدمج الأصوات المحددة ببعضها حيث تتداخل، أو يقرّبها من بعض لينشئ التداخل أولًا.'],
      c: { mode: { ar: 'التداخل', items: ['استخدم التداخل الحالي', 'أنشئ تداخلًا'] }, length: 'المدة', curve: { ar: 'المنحنى', ui: 'chips', items: ['قوة متساوية', 'خطي', 'منحنى S'] } },
      presets: [ps('Smooth', 'ناعم', { length: 1, curve: 'power' }), ps('Quick', 'سريع', { length: 0.3, curve: 'power' }), ps('Long', 'طويل', { length: 3, curve: 's' })]
    },
    audioPan: {
      sec: 'audio.fx', need: 'audio', preview: 'audio',
      icon: '<circle cx="12" cy="12" r="2.2"/><path d="M5.5 7.5a8 8 0 0 0 0 9M18.5 7.5a8 8 0 0 1 0 9" opacity=".6"/><path d="M2.5 5a12 12 0 0 0 0 14M21.5 5a12 12 0 0 1 0 14" opacity=".3"/>',
      name: ['Audio Pan', 'توجيه الصوت (يمين/يسار)'],
      kw: ['pan stereo left right auto pan sweep follow layer width mono', 'توجيه ستيريو يمين يسار تنقل انتقال يتبع طبقة عرض احادي'],
      desc: ['Places the sound left or right, moves it back and forth, sweeps it across as something passes by, or makes it follow a layer on screen.',
        'يضع الصوت يمينًا أو يسارًا، أو يحرّكه ذهابًا وإيابًا، أو يمرّره من جهة لأخرى مع شيء يعبر، أو يجعله يتبع طبقة على الشاشة.'],
      c: {
        mode: { ar: 'التوجيه', ui: 'chips', items: ['ثابت', 'تنقل تلقائي', 'عبور', 'يتبع طبقة'] },
        pan: { ar: 'الموضع', vis: isnt('mode', 'follow'), hint: ['-100 is all left, 100 all right.', '‎-100 يسار تمامًا و 100 يمين تمامًا.'] },
        to: { ar: 'العبور إلى', vis: is('mode', 'sweep') }, rate: { ar: 'السرعة', vis: is('mode', 'auto') }, depth: { ar: 'المدى', vis: is('mode', 'auto') },
        width: 'عرض الستيريو', follow: { ar: 'الطبقة المتبوعة', vis: is('mode', 'follow') }
      },
      presets: [ps('Center', 'الوسط', { mode: 'fixed', pan: 0, width: 100 }), ps('Left', 'يسار', { mode: 'fixed', pan: -100 }), ps('Right', 'يمين', { mode: 'fixed', pan: 100 }),
        ps('Slow Auto', 'تنقل بطيء', { mode: 'auto', pan: 0, rate: 0.25, depth: 80 }), ps('Fast Auto', 'تنقل سريع', { mode: 'auto', pan: 0, rate: 2, depth: 100 }),
        ps('Pass By', 'عبور', { mode: 'sweep', pan: -100, to: 100 }), ps('Mono', 'أحادي', { width: 0 })]
    },
    audioSpeed: {
      sec: 'audio.fx', need: 'audio', preview: 'audio', action: true, runLabel: ['Set Speed', 'غيّر السرعة'],
      icon: '<path d="M12 20a8 8 0 1 1 8-8"/><path d="M12 12l4.5-3.5"/><circle cx="12" cy="12" r="1.3"/>',
      name: ['Audio Speed', 'سرعة الصوت'],
      kw: ['speed slow fast stretch pitch length time stretch tape', 'سرعة بطيء سريع تمديد حدة مدة'],
      desc: ['Plays the sound faster or slower (the pitch follows, like tape), or fits it to an exact length. The start stays where it is.',
        'يشغّل الصوت أسرع أو أبطأ (الحدّة تتغير معه مثل الشريط)، أو يضبطه على مدة محددة. البداية تبقى في مكانها.'],
      c: { mode: { ar: 'الضبط', items: ['السرعة', 'المدة'] }, speed: { ar: 'السرعة', vis: isnt('mode', 'length') }, length: { ar: 'المدة الجديدة', vis: is('mode', 'length') } },
      presets: [ps('Half', 'نصف السرعة', { mode: 'speed', speed: 50 }), ps('Slower', 'أبطأ', { mode: 'speed', speed: 75 }), ps('Faster', 'أسرع', { mode: 'speed', speed: 125 }),
        ps('Double', 'ضعف السرعة', { mode: 'speed', speed: 200 })]
    },

    // ---------------------------------------------------------------- reactive
    audioReact: {
      sec: 'audio.react', need: 'layers', preview: 'audio',
      icon: '<rect x="8" y="4" width="8" height="8" rx="2"/><path d="M3 19h1.5M6 16v6M9 17.5v3M12 15v8M15 17.5v3M18 16v6M20.5 19H22" opacity=".6"/>',
      name: ['Audio React', 'التفاعل مع الصوت'],
      kw: ['audio react music visual pulse bass beat amplitude scale opacity bounce shake', 'تفاعل مع الصوت موسيقى نبض باص ايقاع حجم شفافية قفز اهتزاز'],
      desc: ['The selected layers move with the loudness of a sound: they grow, flash, bounce, turn or shake on the beat. The sound is analysed for you.',
        'الطبقات المحددة تتحرك مع علوّ الصوت: تكبر أو تومض أو تقفز أو تدور أو تهتز مع الإيقاع. يُحلَّل الصوت تلقائيًا.'],
      c: {
        source: SOUND, drive: DRIVE, amount: 'القوة', threshold: { ar: 'العتبة', hint: ['Quieter parts than this are ignored.', 'الأجزاء الأهدأ من هذه القيمة تُهمل.'] },
        smooth: 'التنعيم', channel: { ar: 'القناة', items: ['الاثنتان', 'اليسرى', 'اليمنى'] },
        peak: { ar: 'أعلى مستوى', vis: function () { return false; }, egp: false }
      },
      presets: [ps('Pulse', 'نبض', { drive: 'scale', amount: 40, threshold: 10, smooth: 2 }), ps('Flash', 'وميض', { drive: 'opacity', amount: 100, threshold: 20, smooth: 0 }),
        ps('Bounce', 'قفز', { drive: 'bounce', amount: 60, threshold: 15, smooth: 1 }), ps('Wobble', 'تمايل', { drive: 'rotate', amount: 30, threshold: 10, smooth: 3 }),
        ps('Shake', 'اهتزاز', { drive: 'shake', amount: 50, threshold: 20, smooth: 0 })]
    },
    beatPulse: {
      sec: 'audio.react', need: 'layers', preview: 'audio',
      icon: '<path d="M4 20V8M10 20V4M16 20v-9M22 20V8" opacity=".4"/><circle cx="12" cy="12" r="4.5"/>',
      name: ['Beat Pulse', 'النبض مع الإيقاع'],
      kw: ['beat pulse markers rhythm music kick hit bounce sync', 'نبض ايقاع علامات موسيقى ضربة مزامنة'],
      desc: ['The selected layers hit on every beat marker (made by Beat Markers or your own): punch, bounce, elastic or swell, every beat or every few.',
        'الطبقات المحددة تنبض على كل علامة إيقاع (من أداة علامات الإيقاع أو علاماتك): ضربة أو ارتداد أو مطاطي أو تضخم، على كل ضربة أو كل عدة ضربات.'],
      c: {
        from: { ar: 'الإيقاع من', items: ['علامات طبقة', 'علامات التركيبة'] },
        source: { ar: 'طبقة العلامات', vis: isnt('from', 'comp'), hint: ['None = the sound layer with beat markers is found for you.', 'بدون = تُكتشف طبقة الصوت التي فيها العلامات تلقائيًا.'] },
        drive: DRIVE, amount: 'القوة', decay: 'سرعة التلاشي', shape: { ar: 'الشكل', ui: 'chips', items: ['ضربة', 'ارتداد', 'مطاطي', 'تضخم'] },
        every: 'كل كم علامة', offset: 'تقديم أو تأخير'
      },
      presets: [ps('Punch', 'ضربة', { shape: 'punch', amount: 25, decay: 0.35, every: 1 }), ps('Bounce', 'ارتداد', { shape: 'bounce', amount: 30, decay: 0.5 }),
        ps('Elastic', 'مطاطي', { shape: 'elastic', amount: 35, decay: 0.6 }), ps('Swell', 'تضخم', { shape: 'swell', amount: 20, decay: 0.8 }),
        ps('Every Bar', 'كل مازورة', { every: 4, amount: 40 })]
    },
    beatMarkers: {
      sec: 'audio.react', need: 'audio', preview: 'audio', action: true, runLabel: ['Mark Beats', 'ضع علامات الإيقاع'],
      icon: '<path d="M3 15h1.5M6 12v6M9 13.5v3M12 10v10M15 13.5v3M18 12v6" opacity=".55"/><path d="M6 4v4M12 3v4M18 4v4"/>',
      name: ['Beat Markers', 'علامات الإيقاع'],
      kw: ['beat markers detect tempo bpm grid music sync cut', 'علامات ايقاع كشف سرعة شبكة موسيقى مزامنة قطع'],
      desc: ['Listens to the selected music and drops a marker on every beat (or every bar), or lays a tempo grid. Use them to cut on the beat or drive Beat Pulse.',
        'يستمع للموسيقى المحددة ويضع علامة على كل ضربة (أو كل مازورة)، أو يضع شبكة إيقاع ثابتة. استخدمها للقطع على الإيقاع أو مع أداة النبض.'],
      c: {
        mode: { ar: 'إيجاد الإيقاع', items: ['الاستماع للصوت', 'شبكة إيقاع ثابتة'] },
        sens: { ar: 'الحساسية', vis: isnt('mode', 'bpm') }, gap: { ar: 'أقل مسافة', vis: isnt('mode', 'bpm') },
        bpm: { ar: 'الإيقاع (BPM)', vis: is('mode', 'bpm') }, offset: { ar: 'أول ضربة', vis: is('mode', 'bpm') },
        every: { ar: 'العلامات', ui: 'chips', items: ['كل ضربة', 'كل ضربتين', 'كل مازورة', 'كل 8 ضربات'] },
        target: { ar: 'ضع العلامات على', items: ['طبقة الصوت', 'التركيبة'] }, clear: 'استبدال علامات الإيقاع القديمة'
      },
      presets: [ps('Every Hit', 'كل ضربة', { mode: 'detect', sens: 80, gap: 0.15, every: '1' }), ps('Strong Hits', 'الضربات القوية', { mode: 'detect', sens: 30, gap: 0.35, every: '1' }),
        ps('Bars', 'كل مازورة', { every: '4' }), ps('120 BPM Grid', 'شبكة 120', { mode: 'bpm', bpm: 120, offset: 0 }), ps('90 BPM Grid', 'شبكة 90', { mode: 'bpm', bpm: 90, offset: 0 })]
    },
    audioVisualizer: {
      sec: 'audio.react', need: 'none', preview: 'audio',
      icon: '<path d="M4 18v-4M8 18V8M12 18V5M16 18v-7M20 18v-3"/><path d="M3 21h18" opacity=".4"/>',
      name: ['Audio Visualizer', 'مُصوّر الصوت'],
      kw: ['audio visualizer spectrum bars equalizer waveform circle music podcast', 'مصور الصوت طيف اعمدة معادل موجة دائرة موسيقى بودكاست'],
      desc: ['Bars, lines, dots, a wave or a circle that dance to a sound, on their own layer with your colours. The sound of the comp is used unless you pick one.',
        'أعمدة أو خطوط أو نقاط أو موجة أو دائرة ترقص مع الصوت، على طبقتها الخاصة وبألوانك. يُستخدم صوت التركيبة إلا إذا اخترت صوتًا.'],
      c: {
        source: SOUND, style: { ar: 'النمط', ui: 'chips', items: ['أعمدة', 'خطوط', 'نقاط', 'موجة', 'دائرة'] },
        colorA: 'اللون الداخلي', colorB: 'اللون الخارجي', size: 'الحجم', y: 'الموضع العمودي', height: 'الارتفاع',
        bands: { ar: 'عدد الأعمدة', vis: isnt('style', 'wave') }, thick: 'السماكة', soft: 'النعومة',
        fmin: { ar: 'أقل تردد', vis: isnt('style', 'wave') }, fmax: { ar: 'أعلى تردد', vis: isnt('style', 'wave') },
        side: { ar: 'الاتجاه', items: ['الجهتين', 'للأعلى', 'للأسفل'] }, response: 'سرعة الاستجابة'
      },
      presets: [ps('Classic Bars', 'أعمدة كلاسيكية', { style: 'bars', colorA: '#ffffff', colorB: '#8b5cf6', bands: 64, thick: 8, soft: 10, side: 'both' }),
        ps('Neon Circle', 'دائرة نيون', { style: 'circle', colorA: '#f0abfc', colorB: '#7c3aed', bands: 96, thick: 4, soft: 30 }),
        ps('Fine Lines', 'خطوط رفيعة', { style: 'lines', colorA: '#e9d5ff', colorB: '#a78bfa', bands: 128, thick: 2, soft: 0 }),
        ps('Dots', 'نقاط', { style: 'dots', colorA: '#67e8f9', colorB: '#0891b2', bands: 48, thick: 10, soft: 0 }),
        ps('Wave', 'موجة', { style: 'wave', colorA: '#ffffff', colorB: '#c4b5fd', thick: 4, soft: 20 }),
        ps('Podcast', 'بودكاست', { style: 'bars', colorA: '#fde68a', colorB: '#f59e0b', bands: 32, thick: 14, soft: 0, side: 'a' })]
    },
    autoDuck: {
      sec: 'audio.react', need: 'audio', preview: 'audio',
      icon: '<path d="M3 7h5l3 6h3l3-6h4" /><path d="M3 18h18" opacity=".35"/><path d="M9 18v-3M12 18v-5M15 18v-3" opacity=".7"/>',
      name: ['Auto Duck', 'خفض الموسيقى تلقائيًا'],
      kw: ['auto duck ducking music under voice voiceover podcast sidechain lower', 'خفض الموسيقى تلقائيا تحت الصوت تعليق صوتي بودكاست'],
      desc: ['Select the music: it lowers by itself whenever the voice speaks and comes back up in the pauses, with soft fades.',
        'حدّد الموسيقى: تنخفض تلقائيًا كلما تكلم الصوت وترتفع في فترات الصمت، مع انتقالات ناعمة.'],
      c: { voice: { ar: 'صوت التعليق', hint: ['None = the only other sound is used.', 'بدون = يُستخدم الصوت الآخر الوحيد.'] }, amount: 'مقدار الخفض', threshold: 'العتبة', attack: 'سرعة الخفض', release: 'سرعة الرجوع' },
      presets: [ps('Gentle', 'لطيف', { amount: 6, attack: 0.4, release: 0.8 }), ps('Podcast', 'بودكاست', { amount: 12, attack: 0.25, release: 0.6 }),
        ps('Strong', 'قوي', { amount: 20, attack: 0.1, release: 0.4 }), ps('Radio DJ', 'مذيع راديو', { amount: 24, attack: 0.05, release: 0.3 })]
    }
  });

  // ------------------------------------------------------------------ strings of the two widgets
  var TX = {
    builtIn: ['Built-in', 'المدمجة'], mine: ['My Folder', 'مجلدي'], search: ['Search sounds…', 'ابحث في الأصوات…'], choose: ['Choose a folder', 'اختر مجلدًا'],
    change: ['Change folder', 'تغيير المجلد'], rescan: ['Scan again', 'إعادة الفحص'], noDir: ['Link a folder of your own sound effects (WAV, MP3, AIFF…). Its subfolders become categories.', 'اربط مجلد مؤثراتك الصوتية (WAV و MP3 و AIFF…). المجلدات الفرعية تصبح تصنيفات.'],
    scanning: ['Reading the folder…', 'جاري قراءة المجلد…'], empty: ['No sounds match.', 'لا توجد أصوات مطابقة.'], emptyFav: ['Tap the star on a sound to keep it here.', 'اضغط النجمة على أي صوت ليظهر هنا.'],
    emptyDir: ['No sound files in this folder.', 'لا توجد ملفات صوتية في هذا المجلد.'], more: ['Show more', 'عرض المزيد'], add: ['Add to the comp', 'أضف إلى التركيبة'],
    play: ['Play', 'تشغيل'], stop: ['Stop', 'إيقاف'], fav: ['Favourite', 'المفضلة'], files: ['{n} sounds', '{n} صوت'], cantPlay: ['This file can’t be previewed here, but it can still be added.', 'لا يمكن معاينة هذا الملف هنا، لكن يمكن إضافته.'],
    tip: ['Click to listen, double-click to add.', 'انقر للاستماع، وانقر مرتين للإضافة.'], allSub: ['All', 'الكل'],
    kinds: ['Kind', 'النوع'], randomize: ['Surprise me', 'فاجئني'], vary: ['Another take', 'نسخة أخرى'], auto: ['Play on change', 'تشغيل عند التعديل'],
    designer: ['Sound designer', 'مصمم الأصوات'], library: ['Sound library', 'مكتبة الأصوات'], saving: ['Saving the sound…', 'جاري حفظ الصوت…']
  };
  var CATS = [['all', 'All', 'الكل'], ['fav', '★', '★'], ['whoosh', 'Whooshes', 'ووش'], ['trans', 'Transitions', 'انتقالات'], ['impact', 'Impacts', 'ارتطام'],
    ['ui', 'Interface', 'الواجهات'], ['pop', 'Pops', 'فرقعات'], ['notify', 'Alerts', 'تنبيهات'], ['fx', 'FX', 'مؤثرات']];
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('saasflow.snd.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('saasflow.snd.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  if (SF.icons) {
    SF.icons.names.folder = '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>';
    SF.icons.names.dice = '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/>';
  }
  function tx(api, k, v) { var s = api.pick(TX[k]); if (v) { for (var n in v) { if (v.hasOwnProperty(n)) { s = s.split('{' + n + '}').join(v[n]); } } } return s; }
  function fmtDur(d) { return d ? (d < 10 ? d.toFixed(1) : String(Math.round(d))) + 's' : ''; }
  // a tiny wave picture: 48 values 0..99
  function waveSvg(pk) {
    var d = '';
    for (var i = 0; i < pk.length; i++) { var h = Math.max(0.6, pk[i] / 99 * 10.5), x = (i * 2 + 1).toFixed(1); d += 'M' + x + ' ' + (12 - h).toFixed(2) + 'v' + (2 * h).toFixed(2); }
    return '<svg viewBox="0 0 96 24" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '"/></svg>';
  }
  function pk48(key) {
    var P = SF.snd.peaks(key);
    if (!P) { return null; }
    var out = [], per = P.length / 48, mx = 0.0001, i;
    for (i = 0; i < 48; i++) { var v = 0; for (var k = Math.floor(i * per); k < Math.floor((i + 1) * per); k++) { v = Math.max(v, -P[k][0], P[k][1]); } out.push(v); mx = Math.max(mx, v); }
    return out.map(function (v) { return Math.round(v / mx * 99); });
  }

  // ------------------------------------------------------------------ the sound library (shared with the preview)
  var L = SF.sndLib = { sel: null, files: null, dir: store.get('dir', ''), src: store.get('src', 'lib'), paused: 0, api: null };
  function builtIns(lang) {
    return (window.SF_SOUNDS || []).map(function (s) {
      return { key: 'lib:' + s.id, name: lang === 'ar' ? s.ar : s.en, alt: s.en + ' ' + s.ar + ' ' + s.tags + ' ' + s.cat, cat: s.cat, dur: s.dur, pk: s.pk, url: 'sounds/' + s.file, file: s.file };
    });
  }
  function folderEntries() {
    return (L.files || []).map(function (f) {
      var nm = String(f.n).replace(/\.[^.]+$/, '');
      return { key: 'file:' + f.p, name: nm, alt: f.n + ' ' + (f.d || ''), cat: (f.d || '').split('/')[0], sub: f.d || '', dur: f.dur || null, pk: f.pk || null, path: f.p };
    });
  }
  L.srcOf = function (e) { return e.url || /^(https?:|sounds\/)/.test(e.path || '') ? { key: e.key, url: e.url || e.path } : { key: e.key, path: e.path }; };
  L.select = function (e) { if (L.sel !== e) { L.paused = 0; } L.sel = e; if (e) { store.set('sel', e.key); } };
  // what Add to Comp sends: the built-in sound's file, or your own
  L.payload = function (api) {
    var e = L.sel;
    if (!e) { api.toast('warn', api.t('err.noSound')); return false; }
    if (e.file) { var root = SF.host.extPath(); return root ? { file: root + '/sounds/' + e.file, rel: 'sounds/' + e.file } : { rel: 'sounds/' + e.file }; }
    return { file: e.path };
  };

  SF.widgets = SF.widgets || {};
  SF.widgets.sounds = function (api) {
    var el = api.el, T = function (k, v) { return tx(api, k, v); };
    L.api = api;
    var cat = store.get('cat', 'all'), sub = store.get('sub', ''), query = '', limit = 200, favs = store.get('fav', []);
    if (!Array.isArray(favs)) { favs = []; }
    var root = el('div', { class: 'group snd' });
    var srcSeg = el('div', { class: 'seg snd-src' });
    [['lib', 'builtIn'], ['dir', 'mine']].forEach(function (s) {
      srcSeg.appendChild(el('button', { class: L.src === s[0] ? 'on' : '', 'data-src': s[0], text: T(s[1]), onclick: function () { setSrc(s[0]); } }));
    });
    root.appendChild(el('div', { class: 'group-title' }, [el('span', { text: T('library') }), el('span', { class: 'sp' }), srcSeg]));
    var dirBar = el('div', { class: 'snd-dir' });
    root.appendChild(dirBar);
    var searchIn = el('input', { class: 'text-in', type: 'search', placeholder: T('search'), 'aria-label': T('search') });
    searchIn.addEventListener('input', function () { query = searchIn.value; limit = 200; renderList(); });
    root.appendChild(el('div', { class: 'cs-search' }, [el('span', { html: api.icon('search') }), searchIn]));
    var catsRow = el('div', { class: 'cs-cats' });
    root.appendChild(catsRow);
    var list = el('div', { class: 'snd-list', role: 'listbox' });
    root.appendChild(list);
    var foot = el('div', { class: 'row-hint snd-foot' });
    root.appendChild(foot);

    function entries() {
      var all = L.src === 'dir' ? folderEntries() : builtIns(api.lang()), q = query.trim().toLowerCase();
      var out = all.filter(function (e) {
        if (L.src === 'lib') { if (cat === 'fav') { if (favs.indexOf(e.key) < 0) { return false; } } else if (cat !== 'all' && e.cat !== cat) { return false; } }
        else if (sub && e.cat !== sub) { return false; }
        if (!q) { return true; }
        var hay = (e.name + ' ' + e.alt).toLowerCase();
        return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
      });
      return { all: all, list: out };
    }
    function setSrc(s) {
      L.src = s; store.set('src', s);
      Array.prototype.forEach.call(srcSeg.children, function (b) { b.classList.toggle('on', b.getAttribute('data-src') === s); });
      if (s === 'dir' && L.dir && !L.files) { scan(); }
      renderAll();
    }
    function pickDir() {
      api.call('query', 'soundLibrary', { op: 'pick' }).then(function (r) {
        if (!r || !r.ok) { api.showErr(r); return; }
        if (r.cancel || !r.dir) { return; }
        L.dir = r.dir; store.set('dir', r.dir); sub = ''; store.set('sub', '');
        scan();
      });
    }
    var scanning = false;
    function scan() {
      if (!L.dir) { return; }
      scanning = true; renderAll();
      api.call('query', 'soundLibrary', { op: 'list', dir: L.dir }).then(function (r) {
        scanning = false;
        if (!r || !r.ok) { L.files = []; api.showErr(r); renderAll(); return; }
        L.files = r.files || [];
        renderAll();
      });
    }
    function renderDir() {
      dirBar.innerHTML = '';
      dirBar.classList.toggle('hidden', L.src !== 'dir');
      if (L.src !== 'dir') { return; }
      if (!L.dir) {
        dirBar.appendChild(el('div', { class: 'snd-note', text: T('noDir') }));
        dirBar.appendChild(el('button', { class: 'cpal-btn', html: api.icon('folder') + '<span>' + api.esc(T('choose')) + '</span>', onclick: pickDir }));
        return;
      }
      var nm = String(L.dir).replace(/[\\/]+$/, '').split(/[\\/]/).pop();
      dirBar.appendChild(el('div', { class: 'snd-path', title: L.dir }, [el('span', { html: api.icon('folder') }), el('b', { text: nm }),
        el('small', { text: scanning ? T('scanning') : (L.files ? T('files', { n: L.files.length + (L.files.length >= 3000 ? '+' : '') }) : '') })]));
      dirBar.appendChild(el('button', { class: 'icon-btn mini', title: T('rescan'), 'aria-label': T('rescan'), html: api.icon('restart'), onclick: scan }));
      dirBar.appendChild(el('button', { class: 'icon-btn mini', title: T('change'), 'aria-label': T('change'), html: api.icon('folder'), onclick: pickDir }));
    }
    function renderCats(all) {
      catsRow.innerHTML = '';
      if (L.src === 'lib') {
        CATS.forEach(function (c) {
          catsRow.appendChild(el('button', { class: cat === c[0] ? 'on' : '', title: c[0] === 'fav' ? T('fav') : null, text: api.lang() === 'ar' ? c[2] : c[1],
            onclick: function () { cat = c[0]; store.set('cat', cat); limit = 200; renderAll(); } }));
        });
        return;
      }
      var subs = [];
      all.forEach(function (e) { if (e.cat && subs.indexOf(e.cat) < 0) { subs.push(e.cat); } });
      catsRow.classList.toggle('hidden', !subs.length);
      if (!subs.length) { return; }
      [''].concat(subs.slice(0, 60)).forEach(function (s) {
        catsRow.appendChild(el('button', { class: sub === s ? 'on' : '', text: s || T('allSub'), onclick: function () { sub = s; store.set('sub', s); limit = 200; renderAll(); } }));
      });
    }
    function isPlaying(e) { return SF.snd.playing('lib') && SF.snd.sig('lib') === e.key; }
    function play(e) {
      L.select(e);
      if (isPlaying(e)) { SF.snd.stop(); } else { SF.previews.soundLibrary.transport('restart', api.p()); }
      mark();
    }
    function renderList() {
      var r = entries();
      list.innerHTML = '';
      renderCats(r.all);
      if (L.src === 'dir' && (!L.dir || scanning)) { foot.textContent = ''; return; }
      if (!r.list.length) {
        list.appendChild(el('div', { class: 'cs-empty', text: L.src === 'dir' && !r.all.length ? T('emptyDir') : (cat === 'fav' && !query ? T('emptyFav') : T('empty')) }));
        foot.textContent = '';
        return;
      }
      r.list.slice(0, limit).forEach(function (e) {
        var pk = e.pk || pk48(e.key);
        var row = el('div', { class: 'snd-row' + (L.sel && L.sel.key === e.key ? ' on' : ''), role: 'option', tabindex: '0', 'data-k': e.key, title: e.name,
          onclick: function () { play(e); }, ondblclick: function () { L.select(e); api.apply(); },
          onkeydown: function (ev) { if (ev.key === 'Enter') { play(e); } } });
        row.appendChild(el('button', { class: 'pl', 'aria-label': T('play'), html: api.icon('play'), onclick: function (ev) { ev.stopPropagation(); play(e); } }));
        row.appendChild(el('div', { class: 'nm' }, [el('b', { text: e.name }), el('small', { text: [L.src === 'dir' ? e.sub : '', fmtDur(e.dur)].filter(Boolean).join(' · ') })]));
        row.appendChild(el('div', { class: 'wv' + (pk ? '' : ' none'), html: pk ? waveSvg(pk) : '' }));
        if (L.src === 'lib') {
          var isF = favs.indexOf(e.key) >= 0;
          row.appendChild(el('button', { class: 'st' + (isF ? ' on' : ''), title: T('fav'), 'aria-label': T('fav'), html: api.icon(isF ? 'starOn' : 'star'), onclick: function (ev) {
            ev.stopPropagation();
            var k = favs.indexOf(e.key);
            if (k >= 0) { favs.splice(k, 1); } else { favs.push(e.key); }
            store.set('fav', favs);
            renderList();
          } }));
        }
        row.appendChild(el('button', { class: 'ad', title: T('add'), 'aria-label': T('add'), html: api.icon('plus'), onclick: function (ev) { ev.stopPropagation(); L.select(e); api.apply(); } }));
        list.appendChild(row);
      });
      if (r.list.length > limit) { list.appendChild(el('button', { class: 'btn soft snd-more', text: T('more'), onclick: function () { limit += 200; renderList(); } })); }
      foot.textContent = T('tip');
      mark();
    }
    // play state and newly read waves, without rebuilding the list
    function mark() {
      Array.prototype.forEach.call(list.querySelectorAll('.snd-row'), function (row) {
        var k = row.getAttribute('data-k'), pl = SF.snd.playing('lib') && SF.snd.sig('lib') === k;
        row.classList.toggle('on', !!(L.sel && L.sel.key === k));
        row.classList.toggle('playing', pl);
        var b = row.querySelector('.pl');
        if (b && b.getAttribute('data-on') !== String(pl)) { b.setAttribute('data-on', String(pl)); b.innerHTML = api.icon(pl ? 'pause' : 'play'); b.setAttribute('aria-label', T(pl ? 'stop' : 'play')); }
        var wv = row.querySelector('.wv.none');
        if (wv) { var pk = pk48(k); if (pk) { wv.classList.remove('none'); wv.innerHTML = waveSvg(pk); var f = (L.files || []).filter(function (x) { return 'file:' + x.p === k; })[0]; if (f) { f.pk = pk; var B = SF.snd.buffer(k); if (B) { f.dur = Math.round(B.duration * 100) / 100; } } } }
      });
    }
    function renderAll() { renderDir(); renderList(); }
    // keep the selection across visits
    var want = store.get('sel', '');
    if (!L.sel && want) { var all0 = (want.indexOf('lib:') === 0 ? builtIns(api.lang()) : folderEntries()).filter(function (e) { return e.key === want; }); if (all0[0]) { L.select(all0[0]); } }
    if (!L.sel) { var b0 = builtIns(api.lang()); if (b0.length) { L.select(b0[0]); } }
    if (L.src === 'dir' && L.dir && !L.files) { scan(); }
    renderAll();
    var seen = false, off = SF.snd.on(function () {
      if (document.body.contains(root)) { seen = true; mark(); } else if (seen) { off(); }
    });
    return root;
  };

  // ------------------------------------------------------------------ the sound designer (shared with the preview)
  var Y = function () { return window.SFSynth; };
  var D = SF.sndDes = { cache: {}, auto: store.get('auto', true) };
  function desParams(p) {
    return { len: Number(p.len) || 1, pitch: Number(p.pitch) || 0, bright: (Number(p.bright) || 0) / 100, punch: (Number(p.punch) || 0) / 100, tail: (Number(p.tail) || 0) / 100, seed: Math.round(Number(p.seed) || 1) };
  }
  D.sig = function (p) { var q = desParams(p); return [p.kind || 'whoosh', q.len, q.pitch, q.bright, q.punch, q.tail, q.seed].join('|'); };
  // the designed sound for settings p (cached): { key, data, sr }
  D.render = function (p) {
    var sig = D.sig(p);
    if (D.cache[sig]) { return D.cache[sig]; }
    if (!Y()) { return null; }
    var r = Y().render(p.kind || 'whoosh', desParams(p));
    var keys = Object.keys(D.cache);
    if (keys.length > 24) { delete D.cache[keys[0]]; SF.snd.forget('des:' + keys[0]); }
    D.cache[sig] = { key: 'des:' + sig, data: r.data, sr: r.sr };
    return D.cache[sig];
  };
  function typeName(id, lang) { var t = TYPES.filter(function (x) { return x[0] === id; })[0]; return t ? (lang === 'ar' ? t[2] : t[1]) : id; }
  // Save & Add: the WAV goes next to the project (or in Documents), written by the panel itself when it can
  D.payload = function (api) {
    var p = api.p(), r = D.render(p);
    if (!r) { return false; }
    var b64 = SF.snd.b64(Y().wav(r.data, r.sr)), name = 'SaaSFlow ' + typeName(p.kind, 'en') + ' ' + Math.round(Number(p.seed) || 1);
    if (!SF.host.inAE) { return { file: '/SaaSFlow Sounds/' + name + '.wav' }; }
    api.toast('info', tx(api, 'saving'));
    return api.call('query', 'soundDesigner', { op: 'saveDir' }).then(function (d) {
      if (!d || !d.ok) { throw d || { code: 'writeFailed' }; }
      var cep = window.cep;
      if (cep && cep.fs && cep.fs.writeFile) {
        var dir = String(d.dir).replace(/[\\/]+$/, ''), path = dir + '/' + name + '.wav', k = 2;
        while (cep.fs.stat(path).err === 0 && k < 999) { path = dir + '/' + name + ' ' + k + '.wav'; k++; }
        var w = cep.fs.writeFile(path, b64, cep.encoding.Base64);
        if (w && w.err === 0) { return { file: path }; }
      }
      return api.call('query', 'soundDesigner', { op: 'write', name: name, b64: b64 }).then(function (w2) {
        if (!w2 || !w2.ok) { throw w2 || { code: 'writeFailed' }; }
        return { file: w2.file };
      });
    });
  };
  var thumbs = {};
  function thumb(id) {
    if (thumbs[id]) { return thumbs[id]; }
    if (!Y()) { return ''; }
    var r = Y().render(id, {}), P = Y().peaks(r.data, 48), mx = 0.0001;
    P.forEach(function (q) { mx = Math.max(mx, -q[0], q[1]); });
    thumbs[id] = waveSvg(P.map(function (q) { return Math.round(Math.max(-q[0], q[1]) / mx * 99); }));
    return thumbs[id];
  }
  SF.widgets.designer = function (api) {
    var el = api.el, T = function (k, v) { return tx(api, k, v); };
    var root = el('div', { class: 'group snd-des' });
    root.appendChild(el('div', { class: 'group-title', text: T('kinds') }));
    var grid = el('div', { class: 'snd-kinds' });
    TYPES.forEach(function (t) {
      grid.appendChild(el('button', { class: 'snd-kind' + (api.p().kind === t[0] ? ' on' : ''), 'data-k': t[0], title: api.lang() === 'ar' ? t[2] : t[1],
        html: thumb(t[0]) + '<span>' + api.esc(api.lang() === 'ar' ? t[2] : t[1]) + '</span>',
        onclick: function () {
          var len = (Y() && Y().LEN[t[0]]) || 1;
          api.set('kind', t[0], { noSave: true });
          api.set('len', Math.round(len * 100) / 100, { rerender: true });
          D.play(api.p());
        } }));
    });
    root.appendChild(grid);
    var autoSw = el('button', { class: 'switch' + (D.auto ? ' on' : ''), role: 'switch', 'aria-checked': D.auto ? 'true' : 'false', 'aria-label': T('auto') });
    function rnd(a, b, st) { return Math.round((a + Math.random() * (b - a)) / st) * st; }
    root.appendChild(el('div', { class: 'cpal-actions' }, [
      el('button', { class: 'cpal-btn', html: api.icon('play') + '<span>' + api.esc(T('play')) + '</span>', onclick: function () { D.play(api.p()); } }),
      el('button', { class: 'cpal-btn', html: api.icon('dice') + '<span>' + api.esc(T('randomize')) + '</span>', onclick: function () {
        var p = api.p(), base = (Y() && Y().LEN[p.kind]) || 1;
        api.set('pitch', rnd(-7, 7, 1), { noSave: true }); api.set('bright', rnd(10, 95, 1), { noSave: true }); api.set('punch', rnd(10, 95, 1), { noSave: true });
        api.set('tail', rnd(0, 80, 1), { noSave: true }); api.set('seed', rnd(1, 999, 1), { noSave: true });
        api.set('len', Math.max(0.03, Math.round(base * (0.7 + Math.random() * 0.8) * 100) / 100), { rerender: true });
        D.play(api.p());
      } }),
      el('button', { class: 'cpal-btn', html: api.icon('restart') + '<span>' + api.esc(T('vary')) + '</span>', onclick: function () {
        api.set('seed', (Math.round(Number(api.p().seed) || 1) % 999) + 1, { rerender: true });
        D.play(api.p());
      } })
    ]));
    root.appendChild(el('label', { class: 'snd-auto', onclick: function (e) {
      e.preventDefault();
      D.auto = !D.auto; store.set('auto', D.auto);
      autoSw.className = 'switch' + (D.auto ? ' on' : ''); autoSw.setAttribute('aria-checked', D.auto ? 'true' : 'false');
    } }, [autoSw, el('span', { text: T('auto') })]));
    return root;
  };
  D.play = function (p) { var P = SF.previews.soundDesigner; if (P) { P.transport('restart', p); } };

  // ------------------------------------------------------------------ outside After Effects
  var demoSel = function (demo) { return demo.sel.length; };
  SF.host.demoQ.soundLibrary = function (p) {
    if (p.op === 'pick') { return { ok: true, dir: '/Users/you/Sound Effects' }; }
    if (p.op === 'list') {
      return { ok: true, dir: p.dir, files: (window.SF_SOUNDS || []).slice(0, 18).map(function (s, i) {
        return { n: s.en.replace(/\s+/g, '_') + '.wav', p: 'sounds/' + s.file, d: ['Whooshes', 'Hits', 'Interface/Clicks'][i % 3] };
      }) };
    }
    return { ok: true };
  };
  SF.host.demoQ.soundDesigner = function (p) { return p.op === 'saveDir' ? { ok: true, dir: '/Users/you/Documents/SaaSFlow Sounds' } : { ok: true }; };
  function added(p) {
    var f = String(p.file || p.rel || '');
    if (!f) { return { ok: false, code: 'noSound' }; }
    return { ok: true, code: 'applied', n: 1, msgKey: 'audio.added', name: f.split(/[\\/]/).pop() };
  }
  SF.host.demoA.soundLibrary = added;
  SF.host.demoA.soundDesigner = added;
  SF.host.demoA.audioCrossfade = function (p, demo) { return demoSel(demo) >= 2 ? { ok: true, n: demoSel(demo), msgKey: 'audio.crossfaded' } : { ok: false, code: 'needTwoAudio' }; };
  SF.host.demoA.audioSpeed = function (p, demo) { return { ok: true, n: demoSel(demo) || 1, msgKey: 'audio.speed' }; };
  SF.host.demoA.beatMarkers = function (p) { var n = p.mode === 'bpm' ? Math.round(8 * (Number(p.bpm) || 120) / 60 / Number(p.every || 1)) : 14; return { ok: true, n: 1, msgKey: 'audio.beats', count: n }; };
  ['audioReverb', 'audioEcho', 'audioRadio', 'audioMuffle', 'audioEQ', 'audioReverse', 'audioChorus', 'audioTremolo', 'audioFade', 'audioCrossfade', 'audioPan', 'audioSpeed',
    'audioReact', 'beatPulse', 'beatMarkers', 'audioVisualizer', 'autoDuck'].forEach(function (id) {
    SF.host.demoQ[id] = function () { return { ok: true, none: true }; };
  });
})();
