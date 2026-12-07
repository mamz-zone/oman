/* SaaSFlow panel - Tracking catalogue (2.0): After Effects' own trackers (point, 3D camera, warp stabilizer)
 * and the rigs that use their data: attach, null, screen replace, lock-on and tracked blur */
(function () {
  'use strict';
  var SF = window.SF, TL = SF.tools, S = TL.S;
  var SOURCE = { ar: 'الفيديو المتتبَّع', hint: ['None = the tracked layer of the comp is found for you.', 'بدون = تُكتشف طبقة الفيديو المتتبَّعة تلقائيًا.'] };
  var TRACKER = S('رقم المتتبع', 1, 20, 1, '', { group: 'settings' });
  var POINT = S('رقم النقطة', 1, 4, 1, '');
  var SMOOTH = S('التنعيم', 0, 15, 1, 'f', { hint: ['Averages the track over a few frames to calm jitter.', 'يأخذ متوسط التتبع على عدة إطارات لتهدئة الاهتزاز.'] });
  var REF = S('لحظة الثبات', 0, 3600, 0.01, 's', { group: 'settings', hint: ['The moment the layer sits exactly where you placed it: the playhead when you apply.', 'اللحظة التي تبقى فيها الطبقة في مكانها كما وضعتها: مؤشر الوقت عند التطبيق.'] });
  var isAngle = function (p) { return p.shot === 'angle'; };

  SF.tools.add({
    // ---------------------------------------------------------------- trackers
    cameraTrack: {
      sec: 'track.trackers', need: 'footage', preview: 'cameraTrack', action: true, runLabel: ['Analyze', 'ابدأ التحليل'],
      icon: '<rect x="3" y="7" width="13" height="10" rx="2.2"/><path d="M16 10.5l5-3v9l-5-3"/><path d="M6.5 12h2M7.5 11v2" opacity=".6"/>',
      name: ['Camera Tracker', 'تتبع الكاميرا 3D'],
      kw: ['camera tracker 3d camera track solve match move ground plane points', 'تتبع الكاميرا ثلاثي الابعاد كاميرا تراك حل الكاميرا ارضية نقاط'],
      desc: ['Runs After Effects\' 3D Camera Tracker on the selected video with your settings; the analysis starts right away. When it is done, pick points in the viewer and choose Create Camera, then use the Track Data tools.',
        'يشغّل متتبع الكاميرا ثلاثي الأبعاد في أفتر إفكتس على الفيديو المحدد بإعداداتك، ويبدأ التحليل فورًا. بعد انتهائه اختر نقاطًا في العارض ثم Create Camera، واستخدم أدوات بيانات التتبع.'],
      c: {
        shot: { ar: 'نوع اللقطة', ui: 'chips', items: ['زاوية ثابتة', 'زوم متغير', 'زاوية محددة'] },
        angle: { ar: 'زاوية الرؤية', vis: isAngle },
        method: { ar: 'نوع المشهد', ui: 'chips', items: ['تلقائي', 'عادي', 'مسطح', 'دوران ثابت'] },
        detailed: 'تحليل مفصّل (أبطأ وأدق)', pointSize: 'حجم نقاط التتبع'
      }
    },
    motionTrack: {
      sec: 'track.trackers', need: 'footage', preview: 'motionTrack', action: true, runLabel: ['Add Tracker', 'أضف المتتبع'],
      icon: '<rect x="7.5" y="7.5" width="9" height="9" rx="1.5"/><rect x="4" y="4" width="16" height="16" rx="2.5" stroke-dasharray="2.5 2.5" opacity=".6"/><path d="M12 10.5v3M10.5 12h3"/>',
      name: ['Point Tracker', 'تتبع النقاط'],
      kw: ['motion tracker track point position rotation scale corner pin perspective analyze', 'تتبع الحركة موشن تراك نقطة موضع دوران حجم اربع زوايا منظور'],
      desc: ['Adds a tracker with one point (position), two (rotation and scale) or four (a screen\'s corners), placed and sized on the selected video, and opens the Tracker panel: press Analyze to track.',
        'يضيف متتبعًا بنقطة واحدة (الموضع) أو نقطتين (الدوران والحجم) أو أربع (زوايا شاشة)، موضوعة ومضبوطة الحجم على الفيديو، ويفتح لوحة Tracker: اضغط Analyze للتتبع.'],
      c: {
        kind: { ar: 'ما يُتتبع', ui: 'chips', items: ['الموضع', 'دوران وحجم', 'أربع زوايا'] },
        size: 'حجم منطقة التتبع', spread: { ar: 'تباعد النقاط', vis: function (p) { return p.kind !== 'position'; } }
      }
    },
    stabilize: {
      sec: 'track.trackers', need: 'footage', preview: 'stabilize',
      icon: '<path d="M4 12h3l2-5 3 10 2-5h6" opacity=".45"/><path d="M4 18h16"/>',
      name: ['Stabilizer', 'تثبيت الفيديو'],
      kw: ['stabilize stabilizer warp stabilizer shaky handheld smooth steady', 'تثبيت مثبت ستابلايزر اهتزاز محمول باليد تنعيم ثابت'],
      desc: ['Warp Stabilizer on the selected video, set from here: smooth the handheld motion or lock the shot still, choose the method and how the edges are handled. The analysis runs in the background.',
        'مثبت الفيديو (Warp Stabilizer) على الفيديو المحدد بإعدادات من هنا: نعّم حركة اليد أو ثبّت اللقطة تمامًا، واختر الطريقة وطريقة معالجة الأطراف. التحليل يعمل في الخلفية.'],
      c: {
        result: { ar: 'النتيجة', ui: 'chips', items: ['حركة ناعمة', 'بدون حركة'] },
        smoothness: { ar: 'النعومة', vis: function (p) { return p.result !== 'still'; } },
        method: ['الطريقة', ['الموضع', 'موضع وحجم ودوران', 'منظور', 'تشويه ذكي']],
        framing: ['الأطراف', ['تثبيت فقط', 'تثبيت وقص', 'قص وتكبير تلقائي', 'توليد الأطراف']],
        maxScale: { ar: 'أقصى تكبير', vis: function (p) { return p.framing === 'autoscale'; } },
        detailed: { ar: 'تحليل مفصّل', group: 'settings' }
      }
    },
    trackSmooth: {
      sec: 'track.trackers', need: 'comp', preview: 'trackSmooth', action: true, runLabel: ['Smooth Track', 'نعّم التتبع'],
      icon: '<path d="M3 15l2-3 2 4 2-6 2 5 2-4 2 3 2-2 2 2 2-1" opacity=".45"/><path d="M3 12.5c4-3 6 2 9 0s5-2 9 0"/>',
      name: ['Smooth Track', 'تنعيم التتبع'],
      kw: ['smooth track jitter clean tracking data average', 'تنعيم التتبع تهدئة الاهتزاز تنظيف بيانات متوسط'],
      desc: ['Calms the jitter in tracked points (the selected footage, or the tracked layer of the comp) while keeping every key and the first and last positions.',
        'يهدّئ الاهتزاز في نقاط التتبع (للفيديو المحدد أو الطبقة المتتبَّعة في التركيبة) مع الإبقاء على كل المفاتيح وأول وآخر موضع.'],
      c: { amount: S('قوة التنعيم', 1, 15, 1, 'f'), which: { ar: 'البيانات', ui: 'chips', items: ['نقاط الربط', 'مراكز التتبع', 'الاثنان'] } }
    },

    // ---------------------------------------------------------------- track data
    attachToTrack: {
      sec: 'track.data', need: 'layers', preview: 'attachToTrack',
      icon: '<circle cx="8" cy="15" r="3"/><path d="M10.5 13l6-6"/><rect x="15" y="3.5" width="6" height="5" rx="1.2"/>',
      name: ['Attach to Track', 'الربط بالتتبع'],
      kw: ['attach track follow tracked point pin label stick motion tracking', 'ربط تتبع اتباع نقطة لصق عنوان تثبيت على متحرك'],
      desc: ['The selected layers ride along with a tracked point, keeping their own position and animation; add the tracked rotation and scale, soften the motion, or follow at a lower strength for parallax.',
        'الطبقات المحددة تتحرك مع نقطة متتبَّعة مع بقاء موضعها وحركتها الخاصة؛ أضف الدوران والحجم المتتبَّعين، نعّم الحركة، أو اتبع بقوة أقل لعمق بصري.'],
      c: { source: SOURCE, tracker: TRACKER, point: POINT, strength: 'القوة', smoothing: SMOOTH, rotate: 'اتبع الدوران (نقطتان)', scale: 'اتبع الحجم (نقطتان)', ref: REF }
    },
    trackNull: {
      sec: 'track.data', need: 'comp', preview: 'trackNull',
      icon: '<rect x="5" y="5" width="14" height="14" rx="1.5"/><path d="M12 8v8M8 12h8"/>',
      name: ['Track Null', 'Null للتتبع'],
      kw: ['track null object follow point parent tracker data', 'نل تتبع كائن فارغ اتباع نقطة ربط ابوي'],
      desc: ['Makes a null that follows a track point (with rotation and scale if you like). Layers selected with the footage are parented to it without jumping.',
        'ينشئ Null يتبع نقطة التتبع (مع الدوران والحجم إن أردت). الطبقات المحددة مع الفيديو تُربط به دون أن تقفز من مكانها.'],
      c: { source: SOURCE, tracker: TRACKER, point: POINT, smoothing: SMOOTH, rotate: 'اتبع الدوران (نقطتان)', scale: 'اتبع الحجم (نقطتان)', ref: REF }
    },
    trackCornerPin: {
      sec: 'track.data', need: 'layers', preview: 'trackCornerPin',
      icon: '<path d="M4 6.5l14-2.5 2 15-15-2z"/><circle cx="4" cy="6.5" r="1.3" fill="currentColor"/><circle cx="18" cy="4" r="1.3" fill="currentColor"/><circle cx="20" cy="19" r="1.3" fill="currentColor"/><circle cx="5" cy="17" r="1.3" fill="currentColor"/>',
      name: ['Screen Replace', 'استبدال الشاشة'],
      kw: ['screen replace corner pin perspective 4 point track phone monitor billboard', 'استبدال الشاشة كورنر بن منظور اربع نقاط جوال شاشة لوحة اعلانية'],
      desc: ['Pins the selected layer\'s corners to a 4-point track: put your design on a phone, monitor or billboard in the footage. Grow pushes the corners out to cover the bezel.',
        'يثبّت زوايا الطبقة المحددة على تتبع بأربع نقاط: ضع تصميمك على شاشة جوال أو كمبيوتر أو لوحة إعلانية في الفيديو. التكبير يدفع الزوايا للخارج لتغطية الإطار.'],
      c: {
        source: SOURCE, tracker: TRACKER,
        order: { ar: 'ترتيب النقاط', ui: 'chips', items: ['١ ٢ / ٣ ٤', '١ ٢ / ٤ ٣'], hint: ['Which track point is which corner: top-left, top-right, then the bottom pair.', 'أي نقطة لأي زاوية: أعلى اليسار، أعلى اليمين، ثم الزاويتان السفليتان.'] },
        grow: 'تكبير الزوايا', smoothing: SMOOTH
      }
    },
    lockOn: {
      sec: 'track.data', need: 'footage', preview: 'lockOn',
      icon: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
      name: ['Lock On', 'القفل على نقطة'],
      kw: ['lock on stabilize point center follow subject reverse stabilization tracked', 'قفل على نقطة تثبيت مركز اتباع الهدف تثبيت عكسي'],
      desc: ['The footage moves so the tracked point stays still on screen, where it was or in the middle of the frame. Lock rotation and scale with a 2-point track, and zoom in to hide the edges.',
        'يتحرك الفيديو بحيث تبقى النقطة المتتبَّعة ثابتة على الشاشة، في مكانها أو في منتصف الإطار. اقفل الدوران والحجم بتتبع نقطتين، وكبّر لإخفاء الأطراف.'],
      c: {
        tracker: TRACKER, point: POINT, strength: 'القوة', smoothing: SMOOTH, rotate: 'اقفل الدوران', scale: 'اقفل الحجم', zoom: 'التكبير',
        center: 'ضع النقطة في المنتصف',
        shiftX: { ar: 'إزاحة أفقية', group: 'settings', hint: ['Worked out for you from the track when you apply.', 'تُحسب لك من التتبع عند التطبيق.'] },
        shiftY: { ar: 'إزاحة عمودية', group: 'settings' }, ref: REF
      }
    },
    trackCensor: {
      sec: 'track.data', need: 'comp', preview: 'trackCensor',
      icon: '<circle cx="12" cy="10" r="5.5"/><path d="M9 8.5h6M9 11.5h6" opacity=".6"/><path d="M5.5 20c1.4-2.6 3.8-3.8 6.5-3.8s5.1 1.2 6.5 3.8"/>',
      name: ['Tracked Blur', 'تمويه متتبَّع'],
      kw: ['tracked blur censor face pixelate mosaic license plate hide privacy bar', 'تمويه متتبع اخفاء الوجه بكسلة موزاييك لوحة سيارة خصوصية شريط'],
      desc: ['Hides a face, a plate or a logo: a blur, pixel or solid-bar patch that follows a track point, with a soft edge, an offset and its own size.',
        'يخفي وجهًا أو لوحة سيارة أو شعارًا: منطقة تمويه أو بكسلة أو شريط ملوّن تتبع نقطة التتبع، بحواف ناعمة وإزاحة وحجم خاص.'],
      c: {
        source: SOURCE, tracker: TRACKER, point: POINT,
        style: { ar: 'النمط', ui: 'chips', items: ['تمويه', 'بكسلة', 'شريط'] }, shape: { ar: 'الشكل', ui: 'chips', items: ['بيضاوي', 'مستطيل'] },
        width: 'العرض', height: 'الارتفاع', amount: { ar: 'الشدة', vis: function (p) { return p.style !== 'bar'; } }, feather: 'نعومة الحواف',
        color: { ar: 'لون الشريط', vis: function (p) { return p.style === 'bar'; } }, offsetX: 'إزاحة أفقية', offsetY: 'إزاحة عمودية', smoothing: SMOOTH
      }
    }
  });
})();
// outside After Effects: the trackers answer like the host does
(function () {
  'use strict';
  var H = window.SF.host;
  H.demoA.cameraTrack = function () { return { ok: true, code: 'applied', n: 1, msgKey: 'track.cameraStarted' }; };
  H.demoA.motionTrack = function (p) { return { ok: true, code: 'applied', n: 1, tracker: 'SaaSFlow Track 1', points: p.kind === 'corners' ? 4 : (p.kind === 'rotscale' ? 2 : 1), msgKey: 'track.analyze' }; };
})();
