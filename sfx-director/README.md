<div dir="rtl">

# SFX Director

إضافة لبريمير برو تقرأ التايملاين، وتحدد لحظات القطع وظهور الأيقونات والانتقالات بدقة الفريم. يصمم Claude المؤثرات المناسبة، ويولّدها ElevenLabs، ثم توضع في مكانها على مسارات منفصلة.

<img src="docs/studio.png" width="260" alt="شاشة الاستوديو"> <img src="docs/review.png" width="260" alt="شاشة مراجعة الخطة"> <img src="docs/clip.png" width="260" alt="شاشة تعديل مقطع"> <img src="docs/check.png" width="260" alt="شاشة الفحص">

> **الحالة:** نجح الإصدار 1.2 في كل الفحوص الـ 28 داخل Premiere Pro 27.0.1 على ويندوز. الإصدار 1.4 يقرأ الفيلم لقطة لقطة، ويعامل كل مشهد حسب طابعه، ويفحص كل صوت بعد توليده. لم تُجرَّب الإضافة على ماك بعد. إذا ظهر عطل، شغّل «فحص كامل» من تبويب «الفحص» وأرسل التقرير.

## المتطلبات

- Premiere Pro 25.6 أو أحدث، على Windows أو macOS.
- مفتاح ElevenLabs API بصلاحيات Sound Effects وMusic وUser Read.
- واحد من اثنين لربط Claude:
  - **تطبيق Claude** على الكمبيوتر باشتراك يشمل Claude Code، دون مفتاح.
  - **مفتاح Claude API**، ويُحسب حسب الاستخدام.

## التثبيت

1. نزّل ملف ‎`.ccx` من مجلد [release](release).
2. افتحه بنقرتين، ووافق على التثبيت في Creative Cloud. سيظهر تنبيه بأن الإضافة من خارج متجر أدوبي.
3. في بريمير، افتح **Window > UXP Plugins > SFX Director**.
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

**كيف تعمل القراءة؟** تستخرج الإضافة قائمة اللقطات والمزج والتلاشي وحركة الكاميرا والإضاءة والأماكن المتكررة ومواضع انتقال الفصول، ثم يحدد Claude طابع كل مشهد: هادئ، عاطفي، كلام، ترقّب، أكشن، موشن، حماسي. لكل طابع قواعده:

- **الهادئ والعاطفي:** انتقالات طويلة ناعمة عند تغيّر المكان أو الزمن فقط. لا ضربات، ولا بداية مفاجئة، والصوت دائمًا تحت الموسيقى.
- **الأكشن والموشن:** أصوات قصيرة دقيقة على ما يحدث فعلًا في الصورة.

بعد التوليد تقيس الإضافة كل تسجيل. المفاجئ أو المتكرر أو الفارغ يُطلب مرة أخرى بوصف مصحح، وما يبقى يُهذَّب تلقائيًا.

«يحدده Claude» يترك له فهم النوع، وتختار أنت المستوى: بسيط أو متوسط أو احترافي. في كل الأنواع تختار الأصوات بنفسك، وتحذف الإضافة أي صوت خارج اختيارك. يمكنك حفظ اختياراتك نوعًا خاصًا بك.

«قوة الأصوات» (خفيف، طبيعي، قوي، ضخم) تتحكم في علوّ المكس كله. كل صوت يُضبط على العلوّ المناسب لنوعه بمعيار LUFS، ولا يتجاوز -1 dB.

### مكتبة الأصوات

قبل التوليد، تبحث الإضافة في كل صوت ولّدته من قبل وفي مجلد أصواتك الذي تحدده في الإعدادات. الصوت الموجود لا يستهلك رصيدًا.

لا تتيح ElevenLabs البحث في مكتبتها العامة عبر API. لذلك يفتح زر «ابحث في مكتبة ElevenLabs» الصفحة المناسبة للصوت، وعندما تنزّل ملفًا منها تلتقطه الإضافة وتضعه مكانه.

### الفحص

تبويب «الفحص» يجرّب كل خطوة داخل بريمير ويحدد الاستدعاء الذي فشل. «فحص كامل» يجرّب التعديل أيضًا في تسلسل مؤقت ثم يحذفه. يمكنك إرسال التقرير إلى Claude بزر واحد ليشرح العطل وحله، ولا يتضمن التقرير مفاتيحك.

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

A Premiere Pro panel that finds cuts, pops and transitions to the exact frame, lets Claude design the sound, generates it with ElevenLabs, and places it on separate tracks. Arabic and English interface.

**Status:** version 1.2 passed all 28 checks inside Premiere Pro 27.0.1 on Windows. Version 1.4 reads the film shot by shot, treats each scene by its character, and checks every recording after it is generated. Not yet tried on a Mac. If something fails, run **Full check** in the **Check** tab and send the report.

Needs Premiere Pro 25.6+, an ElevenLabs API key (Sound Effects, Music, User Read), and either the Claude desktop app with a plan that includes Claude Code or a Claude API key. Open the `.ccx` from [release](release), then **Window > UXP Plugins > SFX Director**.

### Development

```bash
npm install
npm test          # engine and pipeline tests, needs ffmpeg
npm run test:ui   # drives the panel in Chromium, needs Playwright
npm run pack      # writes release/SFX-Director-<version>.ccx
```

To run it from source, run `npm run build` and load `dist/manifest.json` in the Adobe UXP Developer Tool.

- `src/core`: frame analysis, planning, audio processing. No Premiere dependency.
- `src/services`: Claude, ElevenLabs, files, settings.
- `src/premiere`: reading and editing the timeline.
- `src/ui`: the panel.

SFX Director is an independent project, not made or endorsed by Adobe, Anthropic or ElevenLabs. MIT licence.
