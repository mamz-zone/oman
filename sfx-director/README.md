<div dir="rtl">

# SFX Director

إضافة لبريمير برو وAfter Effects تقرأ التايملاين، وتحدد لحظات القطع وظهور الأيقونات والانتقالات بدقة الفريم. يصمم Claude المؤثرات المناسبة، ويولّدها ElevenLabs، ثم توضع في مكانها على مسارات منفصلة.

<img src="docs/studio.png" width="260" alt="شاشة الاستوديو"> <img src="docs/review.png" width="260" alt="شاشة مراجعة الخطة"> <img src="docs/clip.png" width="260" alt="شاشة تعديل مقطع"> <img src="docs/ending.png" width="260" alt="شاشة نهاية الموسيقى"> <img src="docs/check.png" width="260" alt="شاشة الفحص">

> **الحالة:** نجح الإصدار 2.2.1 في كل الفحوص الـ 63 داخل Premiere Pro 27.0.1 على ويندوز، ومنها وضع الأصوات والـ Fade ووضع نهاية الموسيقى وتبديلها وإعادتها. الإصدار 2.2.2 أضاف إصلاحات تحمي عملك (الموسيقى ومستوى الصوت والإعدادات)، وقد اجتاز الاختبارات الآلية ولم يُشغَّل بعد داخل بريمير. ونجح الإصدار 2.2.3 في كل الفحوص الـ 56 داخل After Effects 27.0.1 (النسخة العادية) على ويندوز. الإصدار 2.2.4 يصلح قسم نهاية الموسيقى عند تبديل النهايات أو تحريك الطبقات. وجُرّب الإصدار 2.2.5 من أزرار اللوحة نفسها داخل After Effects 27.0.1 على مشروع حقيقي: وضع الأصوات والموسيقى واستبدالها وإزالتها، والنهايات السبع، وتعديل المقاطع، والتراجع. الإصدار 2.3.0 يستمع إلى كل المجلدات الفرعية بالتناوب مع نموذج CLAP، ويضيف زر إعادة تحليل التايملاين وزر مسحه؛ وقد اجتاز الاختبارات الآلية ولم يُشغَّل بعد داخل البرنامجين. وعلى ماك نجح الإصدار 2.3.0 في 59 فحصًا داخل Premiere Pro 26.5.3، وفشل تصدير الفريم لأن صيغة BMP متوفرة في ويندوز فقط؛ يستخدم الإصدار 2.3.1 صيغة PNG على ماك، ولم يُعد الفحص هناك بعد. الإصدار 2.4.0 يغيّر شكل اللوحة كله ويضيف حركة الأزرار وشاشة تحميل واحدة من 0 إلى 100%؛ وقد اجتاز الاختبارات الآلية ولم يُشغَّل بعد داخل البرنامجين. الإصدار 2.5.0 يجعل الحركة على نوابض: العلامة تتمدد وهي تنزلق، والمفتاح يميل تحت الإصبع، وأرقام التحميل تتدحرج، والقوائم تُفتح بالتدريج؛ وقد نجح في كل الفحوص الـ 64 داخل Premiere Pro 27.0.1 على ويندوز. الإصدار 2.5.1 يجعل الحركة أنعم ويُظهر انضغاط الأزرار داخل بريمير، وقد نجح هناك أيضًا في كل الفحوص الـ 64، وفي كل الفحوص الـ 57 داخل After Effects 27.0.1 (النسخة العادية) على ويندوز. الإصدار 2.5.2 يجعل البرنامجين يتشاركان ما سُمع من مجلد أصواتك، وقد نجح في كل الفحوص الـ 57 داخل After Effects 27.0.1، ووصلته نتيجة بريمير كاملة. نسخة الـ Beta من After Effects لم تُجرَّب بعد، ولم تُجرَّب نسخة After Effects على ماك. إذا ظهر عطل، شغّل «فحص كامل» من تبويب «الفحص» وأرسل التقرير.

## المتطلبات

- Premiere Pro 25.6 أو أحدث، على Windows أو macOS.
- أو **After Effects 2022 أو أحدث** (النسخة العادية). نموذج CLAP يحتاج 2025 أو أحدث؛ قبلها تُقاس الأصوات دونه.
- أو **After Effects (Beta)‎ 27.1** أو أحدث، ولها ملف خاص بصيغة UXP.
- مفتاح ElevenLabs API بصلاحيات Sound Effects وMusic وUser Read.
- واحد من اثنين لربط Claude:
  - **تطبيق Claude** على الكمبيوتر باشتراك يشمل Claude Code، دون مفتاح.
  - **مفتاح Claude API**، ويُحسب حسب الاستخدام.

## التثبيت

1. **الأسهل، للبرنامجين معًا على ويندوز:** نزّل `SFX-Director-All` (ملف ‎`.zip`)، وفك ضغطه كاملًا، وأغلق البرنامجين، ثم افتح `Install`. أو نزّل كل نسخة وحدها: ملف ‎`.ccx` من مجلد [release](release): `SFX-Director` لبريمير، و`SFX-Director-AfterEffects-Beta` لنسخة الـ Beta من After Effects.
   - **After Effects العادية:** نزّل `SFX-Director-AfterEffects` (ملف ‎`.zip`)، وفك ضغطه كاملًا، ثم افتح `Install`. بعدها أعد تشغيل After Effects وافتح ‎`Window > Extensions > SFX Director`.
2. افتحه بنقرتين، ووافق على التثبيت في Creative Cloud. سيظهر تنبيه بأن الإضافة من خارج متجر أدوبي.
3. في البرنامج، افتح **Window > UXP Plugins > SFX Director**.
4. في «الإعدادات»، الصق مفتاح ElevenLabs واضغط «حفظ واختبار».

إذا لم يُفتح الملف، حمّل مجلد `dist` ببرنامج Adobe UXP Developer Tool (انظر «للمطورين»).

## الاستخدام

1. افتح التسلسل، واختر نوع الفيديو. عدّل الأصوات المطلوبة وعددها إن أردت، واكتب توجيهاتك.
2. حدد المسارات التي فيها كلام، لتنخفض الموسيقى تحتها.
3. اضغط «حلّل التايملاين».
4. يُفتح تطبيق Claude على مجلد العمل والطلب مكتوب فيه. وافق على المجلد واضغط إرسال، وستكمل الإضافة وحدها عندما ينتهي.
5. راجع الخطة، ثم «ولّد الأصوات»، ثم اسمعها وضعها على التايملاين.

في الوضع التلقائي تُنفَّذ الخطوة الخامسة دون سؤال.

| النوع | المؤثرات | الموسيقى |
|---|---|---|
| ملكة وأعراس عمانية | انتقالات ناعمة وتصاعد خفيف، حتى 5 في الدقيقة | سينمائية هادئة تتغير مع فصول الفيديو، دون طابع عربي |
| سينمائي هادئ | انتقالات ناعمة فقط، حتى 4 في الدقيقة | هادئة، نادرة التغيّر |
| إعلان وموشن | انتقالات وضربات وأيقونات، حتى 24 | تتغير مع الفصول |
| ريلز سريع | كل ما سبق مع خلل رقمي، حتى 30 | كثيرة التغيّر |
| تشويقي وتريلر | ضربات وتصاعد وأجواء وتفاصيل، حتى 24 | تتغير مع الفصول |
| وثائقي وتعليق | أجواء وانتقالات خفيفة، حتى 6 | هادئة تحت الكلام |

**من أين الأصوات؟** من ElevenLabs، أو من مجلد على جهازك. في وضع المجلد لا يوجد اتصال بالإنترنت ولا رصيد ولا حاجة إلى Claude: تقرأ الإضافة المجلد وكل ما بداخله (WAV وMP3 وAIFF)، وتفهم الأسماء العربية والإنجليزية، وتستمع إلى الملفات نفسها إذا كانت أسماؤها رموزًا. تختار ملفًا مختلفًا لكل انتقال وتضبط ذروته على لحظة تغيّر المشهد. ما لا يناسبه أي ملف يبقى صامتًا. (وضع «أختار بنفسي» يحتاج Claude لأنه يصمم كل أنواع المؤثرات.)

**نموذج CLAP:** نموذج مفتوح المصدر من LAION (Apache 2.0) يتعرف على الصوت: انتقال، بوق، صوت إنسان، باب… يعمل داخل الإضافة على جهازك، دون إنترنت أو رصيد. النسخة الكاملة (نحو 40MB) تتضمنه، والنسخة الخفيفة `-light` تعمل دونه وتعتمد على شكل الصوت واسم الملف. للبناء مع النموذج: `node scripts/build.mjs --fetch` ثم `node scripts/pack.mjs`.

**ماذا تريد الآن؟** اختر: موسيقى وانتقالات، أو موسيقى فقط، أو انتقالات فقط، أو «أختار بنفسي». يمكنك توليد الموسيقى أولًا ثم الانتقالات لاحقًا: التحليل محفوظ، ولا يُفحص الفيديو مرة أخرى إلا إذا تغيّرت مقاطعه أو ضغطت «افحص من جديد».

**الانتقالات:** تكتشف الإضافة القصّات والمزج والمرور بالأسود أو الأبيض والسحب والزوم. ذروة الـ Whoosh ونهاية الـ Riser تقعان على لحظة تغيّر المشهد. لكل انتقال مادة صوتية مختلفة، والتسجيل الذي يشبه صوتًا سابقًا في المشروع يُطلب من جديد.

**كيف يُبنى صوت الانتقال؟** من التسجيل نفسه: طبقة عميقة تحته، وصدى معكوس يقود إليه، وتصاعد مرسوم من الصمت حتى لحظة المشهد، ثم صدى طويل في قاعة واحدة مشتركة لكل الفيديو. تتحكم فيه من «العمق والصدى»: خفيف، عميق، عميق جدًا.

**الموسيقى:** تُحرَّك أقرب نوتة إلى كل تغيّر مشهد لتقع عليه، دون تغيير السرعة أكثر من 3%، ومع بقاء المقطع في مكانه وطوله.

**كيف تعمل القراءة؟** تستخرج الإضافة قائمة اللقطات والمزج والتلاشي وحركة الكاميرا والإضاءة والأماكن المتكررة ومواضع انتقال الفصول، ثم يحدد Claude طابع كل مشهد: هادئ، عاطفي، كلام، ترقّب، أكشن، موشن، حماسي. لكل طابع قواعده:

- **الهادئ والعاطفي:** انتقالات طويلة ناعمة عند تغيّر المكان أو الزمن فقط. لا ضربات، ولا بداية مفاجئة، والصوت دائمًا تحت الموسيقى.
- **الأكشن والموشن:** أصوات قصيرة دقيقة على ما يحدث فعلًا في الصورة.

بعد التوليد تقيس الإضافة كل تسجيل. المفاجئ أو المتكرر أو الفارغ يُطلب مرة أخرى بوصف مصحح، وما يبقى يُهذَّب تلقائيًا.

«يحدده Claude» يترك له فهم النوع، وتختار أنت المستوى: بسيط أو متوسط أو احترافي. في كل الأنواع تختار الأصوات بنفسك، وتحذف الإضافة أي صوت خارج اختيارك. يمكنك حفظ اختياراتك نوعًا خاصًا بك.

«قوة الأصوات» (خفيف، طبيعي، قوي، ضخم) تتحكم في علوّ المكس كله. كل صوت يُضبط على العلوّ المناسب لنوعه بمعيار LUFS، ولا يتجاوز -1 dB.

### مهندس الصوت

لا يوضع أي صوت على التايملاين كما جاء، سواء من مجلدك أو من ElevenLabs. تفحصه الإضافة أولًا ثم تعالجه:

- **Multiband Compressor** بأربعة نطاقات: يملأ العمق الناقص، ويخفف الحدّة، ويضبط ما يقفز في كل نطاق وحده. ضربات الأصوات لا تُسحق.
- **الطول:** الصوت القصير يُطال ليناسب الانتقال الطويل، حتى 1.7 مرة للأصوات الهوائية وأقل بكثير لما فيه نغمة، ودون تغيير طبقته. ما زاد عن ذلك يكمله الصدى.
- **الشخصية:** يُقارن الصوت بأصله بعد المعالجة. إذا ابتعد عنه تُعاد المعالجة أخف.
- **Fade in وFade out** نقاط مستوى حقيقية على المقطع نفسه، بحسب صعود الصوت ونزوله، ويمكنك تحريكها بيدك.

اختر القوة: بدون، خفيف، متوازن، قوي. وعند فتح أي صوت في المراجعة ترى ما فُعل به، ويمكنك تغييره له وحده.

### نهاية الموسيقى

حدد الموسيقى على التايملاين، وضع المؤشر حيث تريدها أن تتوقف، وافتح «نهاية الموسيقى». اضغط على أي نهاية لتسمعها مع موسيقاك، ثم ضعها:

| النهاية | ما تسمعه |
|---|---|
| Reverb | تتوقف ويبقى صداها في قاعة كبيرة |
| Echo | آخر ضربة تتكرر على الإيقاع وتبتعد |
| Riser + Whoosh | صعود تدريجي، ثم Whoosh عميق وصدى |
| Tape Stop | تتباطأ وينزل صوتها كشريط أُطفئ |
| Filter Out | تُكتم تدريجيًا |
| Stop + Hit | توقف مفاجئ مع ضربة عميقة |
| Fade Out | انخفاض ناعم حتى الصمت |

- يُضبط التوقف على أقرب نغمة، ولك التحكم بالطول والقوة.
- كل شيء يُصنع من موسيقاك نفسها دون رصيد. الـ Riser والـ Whoosh والضربة يمكن أخذها من مجلدك أو من ElevenLabs.
- تُحذف بقية الموسيقى بعد التوقف، ويمكنك تبديل النهاية أو إعادة الموسيقى كما كانت بزر واحد.

### مكتبة الأصوات

قبل التوليد، تبحث الإضافة في كل صوت ولّدته من قبل وفي مجلد أصواتك الذي تحدده في الإعدادات. الصوت الموجود لا يستهلك رصيدًا.

لا تتيح ElevenLabs البحث في مكتبتها العامة عبر API. لذلك يفتح زر «ابحث في مكتبة ElevenLabs» الصفحة المناسبة للصوت، وعندما تنزّل ملفًا منها تلتقطه الإضافة وتضعه مكانه.

### الفحص

تبويب «الفحص» يغطي كل أجزاء الإضافة في أكثر من 60 فحصًا: الواجهة، ومعالجة الصوت، والتحليل والاختيار، ونموذج CLAP، والملفات ومجلد أصواتك، والتايملاين، والخدمات. يحدد كل فحص الخطوة التي فشلت بالضبط. «فحص كامل» يجرّب التعديل أيضًا (الوضع والـ Fade والاستبدال والنهايات والحذف) في تسلسل مؤقت ثم يحذفه. يمكنك إرسال التقرير إلى Claude بزر واحد ليشرح العطل وحله، ولا يتضمن التقرير مفاتيحك.

### تعديل أي صوت

حدد مقطعًا على التايملاين، من الإضافة أو من ملفاتك (WAV أو AIFF أو MP3)، وافتح «تعديل مقطع». ستجد 26 تأثيرًا جاهزًا مع سلايدر للقوة، وEqualizer بخمسة نطاقات، وFade in وFade out بخمسة منحنيات، وطبقة الصوت والسرعة وReverb وDelay وCompressor وغيرها.

كل تعديل يبدأ من التسجيل الأصلي، فلا تتراكم الخسارة، ويمكن التراجع عنه بـ Undo.

## ملاحظات

- **الفحص** محلي ومجاني. تُرسل إلى Claude اللحظات المهمة فقط، لا كل الفريمات.
- **الرصيد:** الصوت المكرر يُولَّد مرة واحدة، والأصوات المحفوظة لا تُدفع مرتين.
- **الملفات** تُحفظ في مجلد `SFX Director` بجوار مشروعك. لا تحذفه، فالمقاطع مرتبطة به.
- **المفاتيح** مشفّرة على جهازك، ولا تُرسل إلا إلى Claude وElevenLabs.
- **الموسيقى** المولّدة كمقطوعة واحدة حدها 10 دقائق.
- لا ترسل الإضافة الطلب إلى Claude بدلًا منك ولا تصل إلى حسابك، لأن [شروط Anthropic](https://code.claude.com/docs/en/legal-and-compliance) لا تسمح للإضافات بتمرير الطلبات عبر اشتراك المستخدم.

</div>

## English

A Premiere Pro and After Effects panel that finds cuts, pops and transitions to the exact frame, lets Claude design the sound, generates it with ElevenLabs, and places it on separate tracks. Arabic and English interface.

**Status:** version 2.2.1 passed all 63 checks inside Premiere Pro 27.0.1 on Windows, including placing and fading sounds and placing, swapping and undoing a music ending. Version 2.2.2 added fixes that protect your work (music, volume, settings); it passes the automated tests and has not yet been run inside Premiere. Version 2.2.3 passed all 56 checks inside After Effects 27.0.1 (stable) on Windows. Version 2.2.4 corrects the music endings when they are swapped or the layers are moved. Version 2.2.5 was tried through the panel's own buttons inside After Effects 27.0.1 on a real project: placing, replacing and removing sounds and music, the seven endings, editing clips, and undo. Version 2.3.0 listens to all subfolders in turn together with the CLAP model, and adds buttons to analyse the timeline again or clear its analysis; it passes the automated tests and has not yet been run inside either program. The After Effects Beta edition has not been tried yet. On a Mac, version 2.3.0 passed 59 checks inside Premiere Pro 26.5.3 and failed to export a frame, because BMP exists on Windows only; version 2.3.1 uses PNG there and has not been checked again on a Mac. Version 2.4.0 gives the panel a new look, buttons that answer the finger, and one loader from 0 to 100 % for a whole run; it passes the automated tests and has not yet been run inside either program. Version 2.5.0 puts that movement on springs: marks stretch as they slide, the switch leans under the finger, the digits of the loader roll and lists unfold; it passed all 64 checks inside Premiere Pro 27.0.1 on Windows. Version 2.5.1 makes the movement smoother and lets buttons give way inside Premiere too; it passed all 64 checks there as well, and all 57 checks inside After Effects 27.0.1 (stable) on Windows. Version 2.5.2 lets both programs share what was heard in your sound folder; it passed all 57 checks inside After Effects 27.0.1, which took over everything Premiere Pro had heard. After Effects has not been tried on a Mac. If something fails, run **Full check** in the **Check** tab and send the report.

Needs Premiere Pro 25.6+ or After Effects 2022+ (CLAP needs 2025+), or After Effects (Beta) 27.1+, an ElevenLabs API key (Sound Effects, Music, User Read), and either the Claude desktop app with a plan that includes Claude Code or a Claude API key. For both programs at once on Windows, extract `SFX-Director-All-*.zip`, close them and run `Install`. Or one by one: open the `.ccx` from [release](release), then **Window > UXP Plugins > SFX Director**. For stable After Effects, extract `SFX-Director-AfterEffects-*.zip`, run `Install`, restart After Effects and open **Window > Extensions > SFX Director**.

### Development

```bash
npm install
npm test          # engine and pipeline tests, needs ffmpeg
npm run test:ui   # drives the panel in Chromium, needs Playwright
npm run pack      # writes both packages to release/
```

To run it from source, run `npm run build` and load `dist/manifest.json` (Premiere) or `dist-ae/manifest.json` (After Effects) in the Adobe UXP Developer Tool. `dist-cep/` is the CEP panel for stable After Effects; `npm run pack` signs it when `ZXPSIGN` names the command that starts Adobe's ZXPSignCmd. `ELECTRON=/path/to/electron node test/ui-cep.mjs` drives it in a browser with Node.

- `src/core`: frame analysis, planning, audio processing. No Premiere dependency.
- `src/services`: Claude, ElevenLabs, files, settings.
- `src/premiere`, `src/aftereffects`: reading and editing the timeline. The build swaps one for the other.
- `src/checks`: what the **Check** tab runs.
- `src/ui`: the panel.

SFX Director is an independent project, not made or endorsed by Adobe, Anthropic or ElevenLabs. MIT licence.
