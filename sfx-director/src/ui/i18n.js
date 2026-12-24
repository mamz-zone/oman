const AR = {
  "tab.studio": "الاستوديو", "tab.clip": "تعديل مقطع", "tab.settings": "الإعدادات",
  "level.title": "المستوى", "level.simple": "بسيط", "level.medium": "متوسط", "level.pro": "احترافي",
  "level.simple.note": "أصوات خفيفة للحظات المهمة، دون موسيقى",
  "level.medium.note": "أصوات أكثر مع موسيقى ثابتة",
  "level.pro.note": "أصوات لكل شيء، وموسيقى تتنقل بين الهادئ والحماسي",
  "style.title": "نوع الفيديو", "style.auto": "يحدده Claude", "style.ads": "إعلان وموشن", "style.social": "ريلز", "style.cinematic": "سينمائي وتشويقي", "style.documentary": "وثائقي وتعليق",
  "notes.title": "توجيهاتك (اختياري)", "notes.placeholder": "مثال: صمت كامل قبل ظهور الشعار، ثم ضربة عميقة",
  "scope.title": "النطاق", "scope.all": "التسلسل كامل", "scope.inout": "من In إلى Out", "scope.none": "لم تحدد In و Out على التايملاين.",
  "voice.title": "مسارات فيها كلام", "voice.hint": "تنخفض الموسيقى والمؤثرات تلقائيًا تحت الكلام.", "voice.none": "لا توجد مقاطع صوتية على التايملاين.",
  "music.title": "الموسيقى", "music.elevenlabs": "توليد بـ ElevenLabs", "music.files": "ملفاتي", "music.score": "مقطوعة واحدة متغيرة", "music.tracks": "مقطوعة لكل قسم", "music.duck": "خفض الموسيقى تحت الكلام",
  "music.file.choose": "اختر ملفًا", "music.file.formats": "MP3 أو WAV أو AIFF", "music.pickfirst": "اختر ملفًا واحدًا على الأقل قبل التوليد.", "music.styles": "وصف الموسيقى (بالإنجليزية)", "music.energy": "الحماس {n} من 10",
  "density.title": "دقة الفحص", "density.fast": "سريع", "density.accurate": "دقيق", "density.every": "كل فريم",
  "density.hint": "الفحص محلي ومجاني، ويحدد توقيت كل لقطة بالفريم في كل الأوضاع. «كل فريم» أبطأ، ويلتقط الومضات القصيرة جدًا.",
  "mode.title": "طريقة العمل", "mode.review": "مراجعة ثم إضافة", "mode.auto": "تلقائي",
  "mode.auto.hint": "يولّد الأصوات ويضعها مباشرة، ويخصم من رصيدك دون سؤال.",
  "run.analyse": "حلّل التايملاين", "run.cancel": "إيقاف", "run.again": "تشغيل جديد", "run.back": "رجوع", "run.refresh": "تحديث",
  "run.remove": "إزالة أصوات الإضافة السابقة", "run.removed": "عدد المقاطع التي أُزيلت من التايملاين: {n}.",
  "stage.scan": "فحص الفريمات", "stage.frames": "تجهيز الصور", "stage.plan": "Claude يصمم الأصوات", "stage.waiting": "في انتظار Claude Code", "stage.sfx": "توليد المؤثرات", "stage.music": "توليد الموسيقى", "stage.place": "الوضع على التايملاين",
  "code.title": "شغّل Claude Code الآن", "code.step1": "افتح الطرفية (Terminal أو PowerShell) والصق هذا الأمر:", "code.copy": "نسخ الأمر", "code.copied": "نُسخ الأمر", "code.folder": "فتح المجلد",
  "code.step2": "إذا كان Claude Code مفتوحًا على هذا المجلد من قبل، يكفي أن تكتب ‎/sfx فيه. ستُكمل الإضافة وحدها عندما ينتهي.",
  "code.rejected": "لم تُقبل الخطة. اكتب ‎/sfx مرة أخرى وسيصلحها Claude. السبب: {error}",
  "review.title": "الخطة", "review.sounds": "المؤثرات", "review.music": "الموسيقى", "review.scenes": "المشاهد", "review.empty": "لم يقترح Claude أي مؤثر لهذا النطاق.",
  "review.credits": "أصوات للتوليد: {sounds}، بنحو {credits} نقطة.", "review.credits.approx": "تقدير أولي، ويصبح أدق بعد أول تشغيل.", "review.music.unknown": "الموسيقى تُحسب إضافة إلى ذلك.",
  "review.generate": "ولّد الأصوات", "review.place": "ضعها على التايملاين", "review.ready": "الأصوات جاهزة. اسمعها وعدّلها ثم ضعها على التايملاين.",
  "item.prompt": "وصف الصوت (بالإنجليزية)", "item.prompt.changed": "تغيّر الوصف. اضغط «توليد نسخة أخرى» لتسمعه.", "item.duration": "المدة", "item.gain": "مستوى الصوت", "item.pan": "الاتجاه", "item.preset": "التأثير الجاهز", "item.intensity": "قوة التأثير",
  "item.fadein": "Fade in", "item.fadeout": "Fade out", "item.sync": "ما الذي يقع على اللحظة", "sync.start": "بداية الصوت", "sync.peak": "ذروته", "sync.end": "نهايته",
  "item.nudge": "تقديم أو تأخير", "item.listen": "استماع", "item.regenerate": "توليد نسخة أخرى", "item.failed": "تعذر التوليد: {error}", "item.enable": "تفعيل", "item.edit": "تعديل", "item.close": "إغلاق",
  "done.title": "انتهى", "done.text": "المؤثرات: {sounds}. مقاطع الموسيقى: {music}. كلها في مسارات منفصلة، وأصواتك السابقة كما هي.", "done.spent": "استُهلك {n} نقطة من ElevenLabs، والمتبقي {left}.", "done.free": "لم يُستهلك رصيد: كل الأصوات محفوظة من قبل.", "done.failed": "أصوات تعذر توليدها: {n}.",
  "done.next": "لتعديل أي صوت، حدده على التايملاين وافتح «تعديل مقطع».", "done.edit": "تعديل مقطع",
  "clip.load": "افتح المقطع المحدد", "clip.intro": "حدد مقطعًا صوتيًا واحدًا على التايملاين، سواء من الإضافة أو من ملفاتك (WAV أو AIFF أو MP3).", "clip.presets": "تأثيرات جاهزة", "clip.intensity": "قوة التأثير",
  "clip.eq": "Equalizer", "clip.lowcut": "Low cut", "clip.highcut": "High cut", "clip.fades": "Fade", "clip.curve": "شكل المنحنى",
  "curve.smooth": "ناعم", "curve.linear": "خطي", "curve.equal": "متساوي القدرة", "curve.slow": "بطيء", "curve.fast": "سريع",
  "clip.level": "المستوى والتوقيت", "clip.trimstart": "قص من البداية", "clip.trimend": "قص من النهاية", "clip.reverse": "عكس الصوت", "clip.pitch": "طبقة الصوت", "clip.speed": "السرعة",
  "clip.space": "المساحة", "clip.reverb": "Reverb", "clip.size": "حجم المكان", "clip.delay": "Delay", "clip.delaytime": "زمن الصدى", "clip.width": "اتساع الستيريو", "clip.chorus": "Chorus",
  "clip.character": "الطابع", "clip.punch": "حدة الضربة", "clip.comp": "Compressor", "clip.drive": "Saturation", "clip.crush": "تشويه رقمي",
  "clip.original": "الأصل", "clip.listen": "بعد التعديل", "clip.apply": "طبّق على التايملاين", "clip.reset": "إعادة الضبط", "clip.applied": "استُبدل المقطع. الأصل محفوظ، ويمكنك التراجع بـ Undo.",
  "group.basic": "دون تأثير", "group.impact": "ضربات", "group.ui": "أيقونات", "group.motion": "حركة وانتقال", "group.space": "مساحة", "group.character": "طابع", "group.mix": "مكساج",
  "preset.none": "بدون", "preset.punch": "ضربة حادة", "preset.deepHit": "ضربة عميقة", "preset.trailer": "تريلر سينمائي", "preset.tension": "توتر داكن", "preset.crispClick": "نقرة واضحة", "preset.softUi": "أيقونة ناعمة", "preset.glassUi": "زجاجي لامع", "preset.airWhoosh": "هواء خفيف", "preset.fastWhoosh": "انتقال سريع", "preset.heavyWhoosh": "انتقال ثقيل", "preset.riser": "تصاعد", "preset.suckOut": "سحب للداخل", "preset.hall": "قاعة كبيرة", "preset.room": "غرفة", "preset.distant": "بعيد", "preset.echo": "صدى", "preset.dreamy": "حالم", "preset.phone": "هاتف", "preset.underwater": "تحت الماء", "preset.behindWall": "خلف جدار", "preset.lofi": "لو-فاي", "preset.glitch": "خلل رقمي", "preset.slowMotion": "حركة بطيئة", "preset.underVoice": "تحت الكلام", "preset.warmMusic": "موسيقى دافئة", "preset.brightMusic": "موسيقى ساطعة",
  "cat.whoosh": "انتقال", "cat.impact": "ضربة", "cat.riser": "تصاعد", "cat.ui": "أيقونة", "cat.pop": "ظهور", "cat.glitch": "خلل", "cat.foley": "حركة", "cat.ambience": "أجواء", "cat.sub": "عمق", "cat.stinger": "إشارة",
  "set.planner": "الربط مع Claude", "set.planner.code": "Claude Code (اشتراكك)", "set.planner.api": "Claude API",
  "set.planner.code.hint": "تجهّز الإضافة مجلدًا، وتشغّل أنت الأمر ‎/sfx في Claude Code. يُحسب من اشتراكك، دون مفتاح.",
  "set.planner.api.hint": "بضغطة واحدة من داخل بريمير. يحتاج مفتاحًا، ويُحسب حسب الاستخدام.",
  "set.claude.key": "مفتاح Claude API", "set.claude.model": "النموذج", "set.claude.effort": "عمق التفكير", "effort.low": "سريع", "effort.medium": "متوازن", "effort.high": "عميق",
  "set.eleven.key": "مفتاح ElevenLabs API", "set.key.saved": "محفوظ ومشفّر", "set.key.new": "الصق المفتاح هنا", "set.key.save": "حفظ واختبار", "set.key.remove": "حذف", "set.key.get": "إنشاء مفتاح",
  "set.key.ok": "المفتاح يعمل.", "set.balance": "الرصيد: {left} من {limit} نقطة", "set.balance.hidden": "المفتاح يعمل، لكن لا يملك صلاحية قراءة الرصيد (User Read).",
  "set.eleven.hint": "فعّل للمفتاح صلاحيات Sound Effects و Music و User Read.",
  "set.format": "جودة المؤثرات", "format.mp3_44100_128": "MP3 128 (كل الباقات)", "format.mp3_44100_192": "MP3 192 (Creator فأعلى)", "format.wav_48000": "WAV 48 kHz (Pro فأعلى)",
  "set.influence": "الالتزام بالوصف", "set.markers": "إضافة ماركر لكل صوت", "set.language": "اللغة", "set.general": "عام",
  "need.eleven": "أضف مفتاح ElevenLabs أولًا.", "need.claude": "أضف مفتاح Claude API، أو اختر Claude Code.", "need.open": "افتح الإعدادات",
  "unit.sec": "{n} ث", "unit.st": "{n} نصف نغمة",
  "err.NO_PROJECT": "لا يوجد مشروع مفتوح.", "err.NO_SEQUENCE": "افتح تسلسلًا على التايملاين أولًا.", "err.EMPTY_SEQUENCE": "التسلسل فارغ.", "err.CANCELLED": "أُوقف التشغيل، ولم يُضف شيء إلى التايملاين.",
  "err.NETWORK": "تعذر الاتصال بالإنترنت أو بالخدمة. تحقق من الاتصال ثم حاول مرة أخرى.",
  "err.CLAUDE_KEY": "مفتاح Claude API غير صحيح. حدّثه في الإعدادات.", "err.CLAUDE_BILLING": "رصيد Claude API غير كافٍ. أضف رصيدًا من Claude Console.", "err.CLAUDE_RATE": "وصلت إلى حد استخدام Claude API. انتظر قليلًا ثم حاول.", "err.CLAUDE_BUSY": "خوادم Claude مزدحمة الآن. حاول بعد قليل.", "err.CLAUDE_REFUSED": "رفض Claude تحليل هذا المحتوى.", "err.CLAUDE_TOO_LONG": "كانت الخطة أطول من الحد. اختر نطاقًا أقصر أو مستوى أبسط.", "err.CLAUDE_ERROR": "أعاد Claude API خطأ.", "err.PLAN_INVALID": "وصلت خطة غير صالحة. حاول مرة أخرى.",
  "err.ELEVEN_KEY": "مفتاح ElevenLabs غير صحيح. حدّثه في الإعدادات.", "err.ELEVEN_PERMISSION": "المفتاح لا يملك الصلاحية المطلوبة. فعّل Sound Effects و Music للمفتاح.", "err.ELEVEN_QUOTA": "رصيد ElevenLabs لا يكفي.", "err.ELEVEN_FORMAT": "باقتك لا تدعم هذه الجودة. اختر MP3 128 في الإعدادات.", "err.ELEVEN_BUSY": "ElevenLabs مزدحم الآن. حاول بعد قليل.", "err.ELEVEN_ERROR": "أعاد ElevenLabs خطأ.",
  "err.FRAME_EXPORT": "لم يصدّر بريمير الفريم. تأكد أن الوسائط متصلة وأن في القرص مساحة.", "err.FRAME_FORMAT": "تعذرت قراءة الفريم المصدّر.", "err.IMPORT_FAILED": "لم يستورد بريمير ملفات الصوت.", "err.PREMIERE_REJECTED": "رفض بريمير التعديل. تأكد أن المسارات غير مقفلة.", "err.NEED_TRACKS": "أضف {detail} مسار صوت ستيريو فارغًا إلى التسلسل ثم حاول مرة أخرى.", "err.PLACE_INCOMPLETE": "وُضع {detail} فقط من المقاطع. تأكد أن المسارات ستيريو وغير مقفلة، أو تراجع بـ Undo.", "err.PREVIEW_FAILED": "تعذر التشغيل في Source Monitor.", "err.NOTHING_TO_PLACE": "لا توجد أصوات جاهزة للوضع.",
  "err.MUSIC_TOO_LONG": "الموسيقى أطول من 10 دقائق. حدد نطاقًا أقصر، أو اختر مقطوعة لكل قسم.", "err.MUSIC_NO_FILES": "اختر ملف موسيقى واحدًا على الأقل.", "err.SILENT_AUDIO": "كان الصوت الناتج صامتًا. ولّد نسخة أخرى.", "err.UNSUPPORTED_AUDIO": "صيغة الملف غير مدعومة. استخدم WAV أو AIFF أو MP3.", "err.FILE_MISSING": "تعذرت قراءة الملف الأصلي.",
  "err.NO_CLIP_SELECTED": "حدد مقطعًا صوتيًا على التايملاين أولًا.", "err.ONE_CLIP_ONLY": "حدد مقطعًا صوتيًا واحدًا فقط.", "err.CLIP_HAS_NO_FILE": "هذا المقطع غير مرتبط بملف صوتي.", "err.CLIP_SPEED": "سرعة هذا المقطع معدّلة في بريمير. أعدها إلى 100%، ثم غيّر السرعة من هنا.",
  "err.unknown": "حدث خطأ غير متوقع.",
};

const EN = {
  "tab.studio": "Studio", "tab.clip": "Edit clip", "tab.settings": "Settings",
  "level.title": "Level", "level.simple": "Simple", "level.medium": "Medium", "level.pro": "Pro",
  "level.simple.note": "Light sounds on key moments, no music", "level.medium.note": "More sounds over one steady music bed", "level.pro.note": "Sound for everything, music that moves from calm to intense",
  "style.title": "Kind of video", "style.auto": "Let Claude decide", "style.ads": "Ad / motion", "style.social": "Reels", "style.cinematic": "Cinematic", "style.documentary": "Documentary",
  "notes.title": "Your direction (optional)", "notes.placeholder": "For example: full silence before the logo, then one deep hit",
  "scope.title": "Range", "scope.all": "Whole sequence", "scope.inout": "In to Out", "scope.none": "No In and Out points are set on the timeline.",
  "voice.title": "Tracks with speech", "voice.hint": "Music and effects drop automatically under speech.", "voice.none": "There are no audio clips on the timeline.",
  "music.title": "Music", "music.elevenlabs": "Generate with ElevenLabs", "music.files": "My files", "music.score": "One evolving piece", "music.tracks": "One piece per section", "music.duck": "Lower music under speech",
  "music.file.choose": "Choose file", "music.file.formats": "MP3, WAV or AIFF", "music.pickfirst": "Choose at least one file before generating.", "music.styles": "Music description", "music.energy": "Energy {n} of 10",
  "density.title": "Scan detail", "density.fast": "Fast", "density.accurate": "Accurate", "density.every": "Every frame",
  "density.hint": "The scan is local and free, and times each shot to the frame in every mode. \"Every frame\" is slower and also catches very short flashes.",
  "mode.title": "Workflow", "mode.review": "Review, then add", "mode.auto": "Automatic", "mode.auto.hint": "Generates and places the sounds straight away, using credits without asking.",
  "run.analyse": "Analyse timeline", "run.cancel": "Stop", "run.again": "New run", "run.back": "Back", "run.refresh": "Refresh", "run.remove": "Remove earlier plugin sounds", "run.removed": "Clips removed from the timeline: {n}.",
  "stage.scan": "Scanning frames", "stage.frames": "Preparing pictures", "stage.plan": "Claude is designing the sound", "stage.waiting": "Waiting for Claude Code", "stage.sfx": "Generating effects", "stage.music": "Generating music", "stage.place": "Placing on the timeline",
  "code.title": "Run Claude Code now", "code.step1": "Open Terminal or PowerShell and paste this command:", "code.copy": "Copy command", "code.copied": "Copied", "code.folder": "Open folder",
  "code.step2": "If Claude Code is already open in this folder, just type /sfx there. The plugin continues by itself when it finishes.", "code.rejected": "The plan was not accepted. Type /sfx again and Claude will fix it. Reason: {error}",
  "review.title": "Plan", "review.sounds": "Effects", "review.music": "Music", "review.scenes": "Scenes", "review.empty": "Claude suggested no effects for this range.",
  "review.credits": "Sounds to generate: {sounds}, about {credits} credits.", "review.credits.approx": "First estimate; it gets more accurate after one run.", "review.music.unknown": "Music is charged on top.",
  "review.generate": "Generate sounds", "review.place": "Place on timeline", "review.ready": "The sounds are ready. Listen, adjust, then place them on the timeline.",
  "item.prompt": "Sound description", "item.prompt.changed": "The description changed. Press \"New take\" to hear it.", "item.duration": "Length", "item.gain": "Volume", "item.pan": "Pan", "item.preset": "Preset", "item.intensity": "Effect strength",
  "item.fadein": "Fade in", "item.fadeout": "Fade out", "item.sync": "What lands on the moment", "sync.start": "Its start", "sync.peak": "Its hit", "sync.end": "Its end",
  "item.nudge": "Earlier or later", "item.listen": "Listen", "item.regenerate": "New take", "item.failed": "Could not generate: {error}", "item.enable": "Enable", "item.edit": "Edit", "item.close": "Close",
  "done.title": "Done", "done.text": "Effects: {sounds}. Music clips: {music}. All on separate tracks; your existing audio is unchanged.", "done.spent": "Used {n} ElevenLabs credits, {left} left.", "done.free": "No credits used: every sound was already saved.", "done.failed": "Sounds that could not be generated: {n}.",
  "done.next": "To change a sound, select it on the timeline and open \"Edit clip\".", "done.edit": "Edit clip",
  "clip.load": "Open selected clip", "clip.intro": "Select one audio clip on the timeline, from this plugin or your own (WAV, AIFF or MP3).", "clip.presets": "Presets", "clip.intensity": "Effect strength",
  "clip.eq": "Equalizer", "clip.lowcut": "Low cut", "clip.highcut": "High cut", "clip.fades": "Fades", "clip.curve": "Curve", "curve.smooth": "Smooth", "curve.linear": "Linear", "curve.equal": "Equal power", "curve.slow": "Slow", "curve.fast": "Fast",
  "clip.level": "Level and timing", "clip.trimstart": "Trim start", "clip.trimend": "Trim end", "clip.reverse": "Reverse", "clip.pitch": "Pitch", "clip.speed": "Speed",
  "clip.space": "Space", "clip.reverb": "Reverb", "clip.size": "Room size", "clip.delay": "Delay", "clip.delaytime": "Delay time", "clip.width": "Stereo width", "clip.chorus": "Chorus",
  "clip.character": "Character", "clip.punch": "Punch", "clip.comp": "Compressor", "clip.drive": "Saturation", "clip.crush": "Bit crush",
  "clip.original": "Original", "clip.listen": "Edited", "clip.apply": "Apply to timeline", "clip.reset": "Reset", "clip.applied": "Clip replaced. The original is kept, and Undo works.",
  "group.basic": "No effect", "group.impact": "Impacts", "group.ui": "Icons", "group.motion": "Motion", "group.space": "Space", "group.character": "Character", "group.mix": "Mix",
  "preset.none": "None", "preset.punch": "Punch", "preset.deepHit": "Deep hit", "preset.trailer": "Trailer", "preset.tension": "Dark tension", "preset.crispClick": "Crisp click", "preset.softUi": "Soft icon", "preset.glassUi": "Glass", "preset.airWhoosh": "Airy whoosh", "preset.fastWhoosh": "Fast whoosh", "preset.heavyWhoosh": "Heavy whoosh", "preset.riser": "Riser", "preset.suckOut": "Suck-out", "preset.hall": "Large hall", "preset.room": "Room", "preset.distant": "Distant", "preset.echo": "Echo", "preset.dreamy": "Dreamy", "preset.phone": "Phone", "preset.underwater": "Underwater", "preset.behindWall": "Behind a wall", "preset.lofi": "Lo-fi", "preset.glitch": "Glitch", "preset.slowMotion": "Slow motion", "preset.underVoice": "Under voice", "preset.warmMusic": "Warm music", "preset.brightMusic": "Bright music",
  "cat.whoosh": "Whoosh", "cat.impact": "Impact", "cat.riser": "Riser", "cat.ui": "Icon", "cat.pop": "Pop", "cat.glitch": "Glitch", "cat.foley": "Foley", "cat.ambience": "Ambience", "cat.sub": "Sub", "cat.stinger": "Stinger",
  "set.planner": "Claude connection", "set.planner.code": "Claude Code (your plan)", "set.planner.api": "Claude API",
  "set.planner.code.hint": "The plugin prepares a folder and you run /sfx in Claude Code. It counts towards your Claude plan; no key needed.", "set.planner.api.hint": "One click inside Premiere. Needs a key and is billed by use.",
  "set.claude.key": "Claude API key", "set.claude.model": "Model", "set.claude.effort": "Thinking depth", "effort.low": "Fast", "effort.medium": "Balanced", "effort.high": "Deep",
  "set.eleven.key": "ElevenLabs API key", "set.key.saved": "Saved and encrypted", "set.key.new": "Paste the key here", "set.key.save": "Save and test", "set.key.remove": "Remove", "set.key.get": "Create a key", "set.key.ok": "The key works.",
  "set.balance": "Balance: {left} of {limit} credits", "set.balance.hidden": "The key works but may not read the balance (User Read).", "set.eleven.hint": "Give the key the Sound Effects, Music and User Read permissions.",
  "set.format": "Effect quality", "format.mp3_44100_128": "MP3 128 (all plans)", "format.mp3_44100_192": "MP3 192 (Creator and up)", "format.wav_48000": "WAV 48 kHz (Pro and up)",
  "set.influence": "Follow the description", "set.markers": "Add a marker for each sound", "set.language": "Language", "set.general": "General",
  "need.eleven": "Add your ElevenLabs key first.", "need.claude": "Add a Claude API key, or choose Claude Code.", "need.open": "Open settings",
  "unit.sec": "{n} s", "unit.st": "{n} st",
  "err.NO_PROJECT": "No project is open.", "err.NO_SEQUENCE": "Open a sequence on the timeline first.", "err.EMPTY_SEQUENCE": "The sequence is empty.", "err.CANCELLED": "Stopped. Nothing was added to the timeline.", "err.NETWORK": "Could not reach the service. Check your connection and try again.",
  "err.CLAUDE_KEY": "The Claude API key is not valid. Update it in Settings.", "err.CLAUDE_BILLING": "Not enough Claude API credit. Add some in Claude Console.", "err.CLAUDE_RATE": "You reached a Claude API limit. Wait a moment and try again.", "err.CLAUDE_BUSY": "Claude is busy right now. Try again shortly.", "err.CLAUDE_REFUSED": "Claude declined to analyse this content.", "err.CLAUDE_TOO_LONG": "The plan was too long. Choose a shorter range or a simpler level.", "err.CLAUDE_ERROR": "The Claude API returned an error.", "err.PLAN_INVALID": "The plan was not valid. Try again.",
  "err.ELEVEN_KEY": "The ElevenLabs key is not valid. Update it in Settings.", "err.ELEVEN_PERMISSION": "The key lacks a permission. Enable Sound Effects and Music for it.", "err.ELEVEN_QUOTA": "Not enough ElevenLabs credits.", "err.ELEVEN_FORMAT": "Your plan does not include this quality. Choose MP3 128 in Settings.", "err.ELEVEN_BUSY": "ElevenLabs is busy right now. Try again shortly.", "err.ELEVEN_ERROR": "ElevenLabs returned an error.",
  "err.FRAME_EXPORT": "Premiere did not export the frame. Check that media is online and the disk has space.", "err.FRAME_FORMAT": "The exported frame could not be read.", "err.IMPORT_FAILED": "Premiere did not import the audio files.", "err.PREMIERE_REJECTED": "Premiere refused the edit. Check that the tracks are unlocked.", "err.NEED_TRACKS": "Add {detail} empty stereo audio track(s) to the sequence and try again.", "err.PLACE_INCOMPLETE": "Only {detail} clips were placed. Check that tracks are stereo and unlocked, or use Undo.", "err.PREVIEW_FAILED": "Could not play in the Source Monitor.", "err.NOTHING_TO_PLACE": "There are no sounds ready to place.",
  "err.MUSIC_TOO_LONG": "The music is longer than 10 minutes. Set a shorter range or choose one piece per section.", "err.MUSIC_NO_FILES": "Choose at least one music file.", "err.SILENT_AUDIO": "The result was silent. Generate a new take.", "err.UNSUPPORTED_AUDIO": "This file format is not supported. Use WAV, AIFF or MP3.", "err.FILE_MISSING": "The original file could not be read.",
  "err.NO_CLIP_SELECTED": "Select an audio clip on the timeline first.", "err.ONE_CLIP_ONLY": "Select only one audio clip.", "err.CLIP_HAS_NO_FILE": "This clip is not linked to an audio file.", "err.CLIP_SPEED": "This clip's speed was changed in Premiere. Set it back to 100%, then change the speed here.",
  "err.unknown": "Something unexpected went wrong.",
};

export const LANGUAGES = { ar: AR, en: EN };
let current = "ar";
export const setLanguage = (language) => (current = LANGUAGES[language] ? language : "en");
export const isRtl = () => current === "ar";

/**
 * UXP has no text direction setting, so Arabic is wrapped in a right-to-left
 * embedding. That keeps punctuation and mixed English words in reading order.
 */
export const rtl = (text) => (isRtl() && text ? `\u202B${text}\u202C` : text);

export function t(key, values) {
  let text = LANGUAGES[current][key] ?? EN[key] ?? key;
  for (const [name, value] of Object.entries(values || {})) text = text.replace(`{${name}}`, `${value}`);
  return rtl(text);
}

/** Numbers keep their sign on the left even inside Arabic text. */
export const signed = (n, digits) => `\u202A${n > 0 ? "+" : ""}${n.toFixed(digits)}\u202C`;
export const sec = (n) => t("unit.sec", { n: `\u202A${n.toFixed(2)}\u202C` });
export const db = (n) => `\u202A${n > 0 ? "+" : ""}${n.toFixed(1)} dB\u202C`;

export function errorText(error) {
  const key = `err.${error && error.code}`;
  const known = LANGUAGES[current][key];
  const detail = (error && (error.detail || (known ? "" : error.message))) || "";
  if (known && known.includes("{detail}")) return t(key, { detail });
  const main = known ? t(key) : t("err.unknown");
  // Provider text helps when the message is generic; it stays in its own language.
  const show = detail && (!known || /_ERROR$|FRAME_|REJECTED/.test(error.code));
  return show ? `${main} (${detail})` : main;
}
