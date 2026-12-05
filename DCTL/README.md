<div dir="rtl">

# CinematicFilmPro: محرّك المظهر السينمائي لـ DaVinci Resolve

ملف **DCTL** واحد يأخذ لقطتك من صيغة اللوغ (Log) الخاصة بالكاميرا ويوصلها إلى صورة سينمائية نهائية. يتضمّن مظاهر أفلام جاهزة، وهالة الفيلم (Halation)، والتوهّج (Bloom)، وحبيبات الفيلم، وأدوات مختبر الطباعة، وتحويل عرض (DRT) بأسلوب الفيلم لشاشات SDR وHDR.

كل منحنى ومصفوفة في الملف مشتقّ من الوثائق المنشورة لمصنّعي الكاميرات ومن المعايير الدولية، والقائمة الكاملة في قسم [المراجع](#المراجع). الملف مُختبَر آلياً بـ **79 فحصاً رقمياً** تقارن نتائجه بمراجع مستقلة. وكل الصور في هذه الصفحة أنتجها الملف نفسه، ولم يُرسم فيها شيء يدوياً.

![الإعدادات الافتراضية](previews/01_default_classic.jpg)

*الإعدادات الافتراضية (مظهر Classic Warm Print مع هالة وحبيبات وتعتيم خفيف للأطراف) على مشهد اصطناعي بإضاءة غروب.*

---

## البدء السريع

1. انسخ `CinematicFilmPro.dctl` إلى مجلد LUT في Resolve، ثم أعد تشغيل البرنامج (التفاصيل في [التثبيت](#التثبيت)).
2. في صفحة Color، اسحب مؤثر **DCTL** إلى آخر عقدة واختر **CinematicFilmPro**.
3. اضبط **Input Color Space** على صيغة كاميرتك، و**Output** على `Rec.709 Gamma 2.4`، ثم اختر مظهراً من **Film Look**.

---

## المميزات

- **16 صيغة إدخال:**
  - DaVinci Wide Gamut Intermediate وACEScct وACEScg.
  - ARRI LogC3 وLogC4، وSony S-Log3 (SGamut3.Cine وSGamut3).
  - Panasonic V-Log، وCanon Log 3، وRED Log3G10، وBlackmagic Film Gen5.
  - Fujifilm F-Log وF-Log2، وDJI D-Log، وApple Log.
  - لقطات Rec.709 العادية.
- **12 صيغة إخراج:**
  - وضع LMT للمشاريع المُدارة لونياً، ولوغ DWG وACEScct.
  - Rec.709 (غاما 2.4 و2.2)، وsRGB، وRec.2020، وP3 D65، وDisplay P3.
  - HDR بصيغة PQ (Rec.2100 وP3 D65) وصيغة HLG.
- **تحويل عرض سينمائي (DRT):**
  - منحنى نغمي من عائلة ACES 2.0 (Michaelis–Menten).
  - انتقال سلس للألوان الساطعة نحو الأبيض، مع ضغط للنطاق اللوني.
  - تحكّم في ثبات درجة اللون (Hue).
- **10 مظاهر أفلام جاهزة**، وقوة كل منها قابلة للتعديل من 0 إلى 150٪.
- **محرّك ألوان في فضاء Oklab:**
  - التشبّع، والحيوية (Vibrance)، وكثافة الصبغة.
  - تلوين منفصل للظلال والإضاءات (Split Toning)، وتأثير Teal & Orange.
  - **حماية لون البشرة**.
- **أدوات مختبر الطباعة:**
  - أضواء الطابعة (Printer Lights) بنقاط الطباعة الحقيقية (النقطة ≈ 1/12 ستوب).
  - تباين لوغاريتمي حول الرمادي 18٪.
  - تعريض حسب المناطق (ظلال وإضاءات)، وتعريض مسبق (Fade).
- **الهالة والتوهّج:** أنوية بشكل فيزيائي تُحسب بأخذ العينات بالأهمية (Importance Sampling)، والعتبة مُقاسة بالستوب فوق الرمادي.
- **حبيبات الفيلم:**
  - أربعة أنواع: 35mm ناعمة، و35mm قياسية، و16mm، وSuper 8.
  - تتغيّر مع كل إطار، وتكون أقوى في الدرجات المتوسطة كما في الفيلم.
- **العدسة:** تعتيم طبيعي للأطراف بقانون cos⁴، وزيغ لوني جانبي.
- **ضغط النطاق اللوني ACES RGC** بمعاملاته الرسمية، لترويض ألوان أضواء LED والنيون الخارجة عن النطاق.
- **أدوات العمل:**
  - أشرطة نسبة العرض (2.39 و2.35 و2.20 و2.00 و1.85 و1.66 و1.33).
  - مقارنة قبل/بعد بخط فاصل.
  - خريطة ألوان كاذبة للتعريض (False Color)، وقناع مصادر التوهّج.
- **مكتوب للعمل على CUDA وOpenCL وMetal.** تُرجم آلياً بأربعة مترجمات (C99 وC++14 وOpenCL C 1.2 و2.0) دون أي تحذير.

---

## معرض الصور

**قبل وبعد** (يسار الخط: تحويل العرض وحده، يمينه: مظهر Blockbuster):

![قبل وبعد](previews/03_split_before_after.jpg)

**الهالة والتوهّج** على شارع ليلي فيه نيون ومصابيح:

![الهالة والتوهج](previews/04_halation_bloom.jpg)

**تحويل العرض مقابل القص العادي** على مسح للألوان (أفقياً) والتعريض (عمودياً). في الأعلى قص عادي تنكسر فيه الألوان، وفي الأسفل يتّجه كل لون بسلاسة نحو الأبيض:

![تحويل العرض مقابل القص](previews/05_drt_vs_clip.jpg)

**لوحة اختبار** تضمّ تدرّج رمادي ±8 ستوب، ومسحاً للألوان، ولوحة ColorChecker، ودرجات بشرة:

![لوحة الاختبار](previews/06_chart_drt.jpg)

**خريطة التعريض (False Color):**

![خريطة التعريض](previews/07_false_color.jpg)

**أنواع الحبيبات** (مقاطع مكبّرة 200٪):

![الحبيبات](previews/08_grain_stocks.jpg)

**أشرطة نسبة العرض:**

![أشرطة نسبة العرض](previews/09_aspect_mattes.jpg)

---

## التثبيت

**المتطلبات:** DaVinci Resolve **Studio** الإصدار 17 أو أحدث، لأن مؤثر DCTL في ResolveFX متاح في نسخة Studio فقط.

**مسار مجلد LUT:**

<div dir="ltr">

| System | LUT folder |
|---|---|
| Windows | `C:\ProgramData\Blackmagic Design\DaVinci Resolve\Support\LUT` |
| macOS | `/Library/Application Support/Blackmagic Design/DaVinci Resolve/LUT` |
| Linux | `/opt/resolve/LUT` |

</div>

1. انسخ الملف `CinematicFilmPro.dctl` إلى مجلد LUT. يمكنك أيضاً فتح المجلد من داخل البرنامج عبر **Project Settings → Color Management → Lookup Tables → Open LUT Folder**.
2. **أعد تشغيل Resolve.** زر Update Lists يحدّث قوائم LUT، لكنه قد لا يحدّث قائمة مؤثر DCTL.
3. في صفحة **Color**:
   1. افتح مكتبة المؤثرات (Effects) وابحث عن **DCTL**.
   2. اسحبه إلى عقدة (Node).
   3. اختر **CinematicFilmPro** من قائمة **DCTL List** في لوحة الإعدادات.

> هذا DCTL من نوع Texture، أي أنه يقرأ البكسلات المجاورة لحساب الهالة والتوهّج والزيغ اللوني. طبّقه عبر مؤثر DCTL في ResolveFX، فهي الطريقة التي تظهر بها لوحة الإعدادات.

**إذا ظهرت رسالة DCTL Build Error:**

1. تأكّد أن لديك أحدث نسخة. رقم الإصدار مكتوب في السطر الثاني من الملف.
2. استبدل الملف القديم في مجلد LUT بالجديد، ثم أعد تشغيل Resolve.
3. إن استمرت الرسالة، فأرسل نصها كاملاً لإصلاحها.

---

## طرق الاستخدام

### 1. من اللوغ إلى الصورة النهائية (مشروع غير مُدار لونياً)

1. في Project Settings، اجعل Color Science هو **DaVinci YRGB**، وTimeline Color Space هو **Rec.709 Gamma 2.4**.
2. أجرِ التصحيحات الأساسية (التوازن والتعريض) في عقد قبل الـ DCTL، وهي تعمل على صورة اللوغ.
3. ضع CinematicFilmPro في **آخر عقدة**، واضبط:
   - **Input Color Space** على لوغ الكاميرا، مثلاً `ARRI LogC3 AWG3`.
   - **Output** على `Rec.709 Gamma 2.4` للتلفزيون والويب، أو `sRGB`، أو `Rec.2100 PQ` لنسخة HDR.

يتولّى الملف هنا كل شيء، ومن ذلك تحويل العرض. الصورة بعده جاهزة للعرض، لذا قصِر أي عقد تأتي بعده على اللمسات الخفيفة.

### 2. مشروع مُدار لونياً (DaVinci Wide Gamut)

1. في Project Settings، اضبط:
   - Color Science: **DaVinci YRGB Color Managed**.
   - Color processing mode: **Custom**.
   - Timeline color space: **DaVinci WG/Intermediate**.
   - Output color space: حسب التسليم (مثلاً Rec.709 Gamma 2.4).
2. في الـ DCTL، اضبط **Input** على `DaVinci Wide Gamut Intermediate`، و**Output** على `Same as Input Scene Log` (وهما القيمتان الافتراضيتان).

يعمل الملف هنا كـ **LMT**، أي تحويل لتعديل المظهر. يطبّق المظهر والهالة والحبيبات على الضوء الخطّي للمشهد، ثم يعيد الصورة بصيغة DaVinci Intermediate، ويتولّى Resolve تحويل العرض. إعدادات DRT لا تؤثّر في هذا الوضع.

### 3. مشروع ACES

اضبط Color Science على **ACEScct**، ثم اضبط في الـ DCTL **Input** على `ACEScct` و**Output** على `Same as Input Scene Log`. يعمل الملف عندها كـ LMT قبل تحويل الإخراج في ACES.

### 4. لقطات Rec.709 عادية (هاتف أو كاميرا بلا لوغ)

اضبط **Input** على `Rec.709 Video Inverse DRT`، و**Output** على `Same as Input Scene Log` (وهذا يُخرج Rec.709 Gamma 2.4).

يعكس الملف تحويل العرض الخاص به ليقدّر الضوء الخطّي للمشهد، ثم يطبّق المظهر والهالة والحبيبات، ثم يعيد التصيير. إذا كان المظهر None والتأثيرات معطّلة، تخرج الصورة كما دخلت (أقصى خطأ مُقاس 7×10⁻⁵). هذا الوضع تقديري بطبيعته، لأن طريقة تصيير الكاميرا الأصلية غير معروفة.

### 5. تسليم HDR

1. اضبط **Output** على `Rec.2100 PQ` أو `P3 D65 PQ` أو `Rec.2100 HLG`.
2. اضبط **DRT HDR Peak Nits** على ذروة شاشة الماسترينغ، مثلاً 1000.

يرتفع الرمادي 18٪ تلقائياً من 10 نِت في SDR إلى نحو 14.7 نِت عند ذروة 1000 نِت، وهي نفس قيمة ACES 2.0. ولا تتجاوز أي قيمة الذروة المختارة، وهذا مُتحقَّق منه في الاختبارات. في HLG يُطبَّق عكس OOTF وفق BT.2100.

---

## دليل الإعدادات

نصف القطر والأحجام بالبكسل محسوبة على صورة بارتفاع 1080، وتتناسب تلقائياً مع أي دقة أخرى.

### فضاء اللون

| الإعداد | الافتراضي | الوظيفة |
|---|---|---|
| Input Color Space | DaVinci Wide Gamut Intermediate | صيغة اللقطة الداخلة (16 خياراً). |
| Output | Same as Input Scene Log | **Same as Input:** يعيد الصورة بصيغة الإدخال نفسها (وضع LMT).<br>**DaVinci Wide Gamut Intermediate وACEScct:** إخراج لوغ مشهدي.<br>**باقي الخيارات:** صورة نهائية للعرض عبر تحويل العرض المدمج. |

### المظهر

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Film Look | Classic Warm Print | 10 خيارات | المظهر الجاهز (انظر [المظاهر الجاهزة](#المظاهر-الجاهزة)). |
| Look Strength | 1.0 | 0 – 1.5 | قوة المظهر: 0 يلغيه، و1 قوته الأصلية، وما فوق 1 يبالغ فيه. |

### التصحيح الأساسي

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Exposure Stops | 0 | ±6 | التعريض بالستوب على الضوء الخطّي، وكل +1 يضاعف الضوء. |
| Temperature | 0 | ±1 | حرارة اللون على منحنى بلانك، وكل 1 يعادل 100 مايرد (mired). القيم الموجبة تُدفئ الصورة. |
| Tint | 0 | ±1 | الانحراف بين الأخضر والأرجواني عن منحنى بلانك، وكل 1 يعادل 0.02 Duv. القيم الموجبة تضيف أرجوانياً. |
| Contrast | 1.0 | 0.5 – 2 | تباين لوغاريتمي حول الرمادي 18٪، والأسود يبقى في مكانه. |
| Shadows Stops | 0 | ±2 | تعريض الظلال (نحو 2.5 ستوب تحت الرمادي فأقل) بانتقال ناعم ودون تغيير درجة اللون. |
| Highlights Stops | 0 | ±2 | تعريض الإضاءات (نحو 2.5 ستوب فوق الرمادي فأكثر). القيم السالبة تستعيد تفاصيلها. |
| Fade Black Lift | 0 | 0 – 1 | تعريض مسبق للفيلم (Flashing) يرفع الأسود ويليّن الظلال، ويبقى الرمادي في مكانه. |

### اللون

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Saturation | 1.0 | 0 – 2 | التشبّع في فضاء Oklab، ولا يتغيّر أثره مع التعريض. |
| Vibrance | 0 | ±1 | يزيد تشبّع الألوان الباهتة أكثر من المشبعة، ويُخفَّف أثره على البشرة. |
| Color Density | 0 | 0 – 1 | كثافة الصبغة كما في الطباعة الطرحية: تصير الألوان المشبعة أعمق وأغمق، فتبدو "غنية". |
| Printer Light Red / Green / Blue | 0 | ±24 | أضواء الطابعة بالنقاط، والنقطة = 0.025 log E ≈ 1/12 ستوب. القيمة الموجبة تزيد ذلك اللون في الصورة.\* |
| Shadow Tint Hue / Amount | 215° / 0 | 0–360 / 0–1 | لون الظلال وقوته (زاوية Oklab، انظر [جدول الزوايا](#جدول-زوايا-الألوان)). |
| Highlight Tint Hue / Amount | 65° / 0 | 0–360 / 0–1 | لون الإضاءات وقوته. |
| Tint Balance | 0 | ±1 | يحرّك نقطة الفصل بين الظلال والإضاءات (حتى ±2 ستوب). القيمة الموجبة تمدّ لون الظلال إلى درجات أفتح. |
| Teal and Orange | 0 | 0 – 1 | يجذب الألوان نحو البرتقالي (52°) والأزرق المخضرّ (232°)، مع حماية البشرة. |
| Skin Protection | 0.5 | 0 – 1 | يحمي البشرة (زاوية نحو 45° وتشبّع معتدل) من تدوير الألوان، والتلوين المنفصل، وتأثير Teal & Orange. |

\* في المختبر التقليدي يكون الاتجاه معكوساً: زيادة الضوء الأحمر تعرّض الطبقة الحساسة للأحمر أكثر، فتتكوّن صبغة سماوية أكثر وتميل النسخة إلى السماوي ([Kodak](https://www.kodak.com/content/products-brochures/Film/Additive-and-Subtractive-Printing-on-Motion-Picture-Film-tib5207.pdf)). اخترنا هنا الاتجاه البديهي في التلوين الرقمي.

### الهالة (Halation)

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Halation Amount | 0.35 | 0 – 2 | قوة الهالة. القيمة 0 تعطّلها وتوفّر وقت المعالجة. |
| Halation Radius | 12 | 1 – 100 | نصف القطر بالبكسل. |
| Halation Threshold Stops | 2.5 | 0 – 8 | لا يولّد هالةً إلا الضوء الذي يتجاوز الرمادي 18٪ بهذا العدد من الستوبات. |
| Halation Warmth | 0.3 | 0 – 1 | لون الهالة، من الأحمر (0) إلى البرتقالي (1). |

### التوهّج (Bloom)

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Bloom Amount | 0 | 0 – 2 | قوة التوهّج، وهو معطّل افتراضياً. |
| Bloom Radius | 60 | 2 – 300 | نصف القطر بالبكسل. |
| Bloom Threshold Stops | 3 | 0 – 8 | عتبة الضوء المتوهّج بالستوب فوق الرمادي. |
| Glow Quality | Normal 32 | 16 / 32 / 64 / 128 | عدد العينات لكل بكسل للهالة، وللتوهّج ضعفه. استخدم Fast أثناء العمل، وHigh أو Ultra للتصدير النهائي. |

### الحبيبات (Grain)

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Grain Stock | Standard 35mm | 4 خيارات | حجم الحبيبات وقوّتها: Fine 35mm ناعمة، وStandard 35mm قياسية، وCoarse 16mm خشنة، وSuper 8 خشنة جداً. |
| Grain Amount | 0.35 | 0 – 2 | الشدّة. عند 1 تبلغ نحو 0.12 ستوب (RMS) في الدرجات المتوسطة، وهذه قيمة مُقاسة. |
| Grain Size | 1.0 | 0.25 – 4 | حجم الحبيبات. |
| Grain Color | 0.35 | 0 – 1 | عند 0 تكون الحبيبات أحادية اللون، وعند 1 تكون مستقلة لكل قناة (غيوم الصبغة). |
| Grain Seed | 0 | 0 – 1000 | بذرة النمط العشوائي. |
| Animate Grain and Glow | مفعّل | — | يغيّر نمط الحبيبات وضجيج عينات التوهّج مع كل إطار. |

### العدسة

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| Vignette Amount | 0.15 | ±1 | تعتيم الأطراف بقانون cos⁴ الطبيعي، والقيم السالبة تفتّح الأطراف. |
| Vignette Size | 1.0 | 0.2 – 3 | حجم المنطقة غير المتأثرة. |
| Vignette Roundness | 0.5 | 0 – 1 | الشكل: عند 0 يكون بيضوياً يتبع نسبة الإطار، وعند 1 يكون دائرياً. |
| Chromatic Aberration px | 0 | 0 – 12 | زيغ لوني جانبي يزيح الأحمر والأزرق في اتجاهين متعاكسين نحو أطراف الإطار. |

### النطاق اللوني

| الإعداد | الافتراضي | الوظيفة |
|---|---|---|
| Gamut Compression ACES RGC | مفعّل | يعيد ألوان الكاميرا الخارجة عن النطاق (كأضواء LED الزرقاء والنيون) إلى داخله بنعومة، بمعاملات ACES الرسمية. لا يُطبَّق على إدخال Rec.709. |

### تحويل العرض (DRT)

تؤثّر هذه الإعدادات فقط في مخرجات العرض (من Rec.709 حتى HLG).

| الإعداد | الافتراضي | المدى | الوظيفة |
|---|---|---|---|
| DRT Print Contrast | 1.0 | 0.6 – 1.6 | تباين "النسخة المطبوعة"، أي ميل المنحنى النغمي. |
| DRT Black Toe | 0.04 | 0 – 0.2 | انحناءة الأسود (تعويض الوهج)، وكلما زادت صار الأسود أعمق وأنعم. |
| DRT White Point Stops | 9.47 | 5 – 13 | عدد الستوبات فوق الرمادي التي تبلغ عندها الصورة الأبيض الكامل. القيمة الافتراضية تعني أن قيمة المشهد 128 تبلغ 100 نِت كما في ACES 2.0، وزيادتها تعطي الإضاءات مجالاً أكبر. |
| DRT Hue Fidelity | 0.6 | 0 – 1 | يعيد درجات الظلال والدرجات المتوسطة إلى لون المشهد الأصلي، ويترك الإضاءات الساطعة تتّجه نحو الأبيض كما في الفيلم. |
| DRT HDR Peak Nits | 1000 | 300 – 4000 | ذروة السطوع لمخرجات PQ وHLG. |

### أدوات العمل

| الإعداد | الافتراضي | الوظيفة |
|---|---|---|
| Aspect Ratio Matte | Off | أشرطة بأسود حقيقي بصيغة الإخراج، لنسب 2.39 و2.35 و2.20 و2.00 و1.85 و1.66 و1.33. |
| View | Final | **Final:** الصورة النهائية.<br>**Split Before After:** يسار الخط تحويل العرض وحده دون أي تعديل إبداعي، ويمينه النتيجة الكاملة.<br>**False Color Exposure:** خريطة التعريض (الجدول أدناه).<br>**Glow Source Mask:** ما تلتقطه الهالة والتوهّج، لضبط العتبات. |
| Split Position | 0.5 | موضع خط المقارنة. |

**ألوان خريطة التعريض:** يُقاس التعريض بالستوب نسبةً إلى الرمادي 18٪، على ضوء المشهد قبل إضافة الحبيبات.

| اللون | المنطقة (ستوب عن الرمادي) | المعنى |
|---|---|---|
| بنفسجي | أقل من −6.5 | أسود مسحوق |
| أزرق | من −6.5 إلى −4.5 | ظلال عميقة |
| أزرق سماوي | من −4.5 إلى −2.5 | تفاصيل الظلال |
| أخضر | من −0.5 إلى +0.5 | الرمادي 18٪ (المرجع) |
| وردي | من +1 إلى +2 | المستوى المعتاد للبشرة الفاتحة المضاءة جيداً |
| أصفر | من +4 إلى +5.5 | إضاءات ساطعة |
| برتقالي | من +5.5 إلى +6.5 | قرب حدّ التشبّع |
| أحمر | أكثر من +6.5 | خطر فقدان التفاصيل |
| رمادي | باقي المناطق | صورة رمادية للمرجع |

في وضع LMT تُحوَّل ألوان الخريطة وقناع التوهّج بحيث يعرضها تحويل الإخراج في المشروع بألوان قريبة من هذه.

---

## المظاهر الجاهزة

![المظاهر العشرة](previews/02_looks.jpg)

| # | المظهر | الوصف |
|---|---|---|
| 0 | None | تحويل العرض وحده دون مظهر. |
| 1 | Classic Warm Print | نسخة طباعة دافئة: ألوان كثيفة، وظلال باردة قليلاً، وإضاءات دافئة. هذا هو المظهر الافتراضي. |
| 2 | Blockbuster Teal Orange | مظهر أفلام الحركة: بشرة برتقالية، وظلال زرقاء مخضرّة، وتباين أعلى. |
| 3 | Cool Fuji Style Print | طباعة أبرد: أخضر يميل إلى الأزرق المخضرّ، وأحمر يميل إلى الأرجواني، وتشبّع أهدأ. |
| 4 | Bleach Bypass | تجاوز التبييض: تشبّع منخفض وتباين عالٍ، كأن الفضة بقيت في الفيلم. |
| 5 | Vintage 70s Fade | طباعة سبعينيات باهتة: أسود مرفوع، وظلال تميل إلى الأرجواني، وإضاءات مصفرّة. |
| 6 | Noir Thriller | إثارة قاتمة: ألوان خافتة تميل إلى الأخضر السماوي. |
| 7 | Golden Hour | ساعة ذهبية: دفء، وتشبّع أعلى في الألوان الدافئة. |
| 8 | Day for Night | ليل من نهار: تعريض أقل بستوبين، وأزرق، وتشبّع منخفض، لمحاكاة الليل من لقطات نهارية. |
| 9 | Black and White Film | فيلم أبيض وأسود بتباين أعلى. |

يمكنك البناء فوق أي مظهر: الإعدادات اليدوية (التشبّع، والتلوين، وأضواء الطابعة وغيرها) تُضاف إلى المظهر ولا تلغيه.

### جدول زوايا الألوان

تستخدم إعدادات Hue زوايا فضاء Oklab، وهي تختلف عن عجلة HSV المعتادة:

| اللون | الزاوية |
|---|---|
| أحمر | 29° |
| البشرة | ≈45° |
| برتقالي | ≈52° |
| أصفر | 110° |
| أخضر | 142° |
| سماوي | 195° |
| أزرق مخضرّ (Teal) | ≈232° |
| أزرق | 264° |
| أرجواني | 328° |

---

## مسار المعالجة

كل العمليات الإبداعية تجري على الضوء الخطّي للمشهد، بهذا الترتيب:

1. **القراءة وفك الترميز:** تُقرأ البكسلات مع الزيغ اللوني، ثم تُحوَّل صيغة الكاميرا إلى ضوء خطّي في فضاء DaVinci Wide Gamut.
2. **ضغط النطاق** بخوارزمية ACES RGC.
3. **التعريض وتعتيم الأطراف وتوازن الأبيض.**
4. **الهالة والتوهّج**، قبل الاستجابة النغمية للفيلم كما يحدث في الواقع.
5. **مناطق التعريض** (الظلال والإضاءات).
6. **التباين اللوغاريتمي** حول الرمادي.
7. **أضواء الطابعة.**
8. **محرّك الألوان (Oklab):**
   - المظهر وTeal & Orange.
   - التشبّع والحيوية.
   - التلوين المنفصل وكثافة الصبغة.
9. **الحبيبات**، ثم **التعريض المسبق** (Fade).
10. **الإخراج:** صيغة لوغ (وضع LMT)، أو تحويل العرض إلى SDR أو HDR.
11. **أدوات العرض والأشرطة.**

---

## الأساس العلمي

- **فضاء العمل:** يجري كل شيء على الضوء الخطّي للمشهد في DaVinci Wide Gamut. في هذا الفضاء يُجمع الضوء ويُضرب كما في الواقع، فتتصرّف الهالة والتوهّج والتعريض تصرّفاً فيزيائياً.
- **منحنيات الكاميرات ومصفوفاتها:**
  - كُتب كل منحنى من الوثيقة الرسمية لصانعه.
  - حُسبت المصفوفات من الإحداثيات اللونية المنشورة بطريقة NPM المعيارية (SMPTE RP 177)، مع تكييف CAT02 لأبيض ACES.
  - السكربت `tools/derive_constants.py` يعيد اشتقاق كل رقم.
- **المنحنى النغمي:**
  - هو منحنى Michaelis–Menten مع "قدم" لتعويض الوهج (Daniele Siragusano)، وهو أساس منحنى ACES 2.0.
  - يستخدم ثوابت ACES 2.0 نفسها: تباين 1.15، وقدم 0.04، والرمادي 18٪ عند 10.013 نِت، ونقطة الأبيض 128 ترتفع حتى 896 مع ذروة HDR.
  - يُحلّ بصيغة مغلقة، بحيث يقع الرمادي والأبيض في مكانهما تماماً.
- **تحويل العرض:**
  - يُطبَّق المنحنى على كل قناة على حدة، في فضاء تصيير ألوانه الأساسية (Primaries) مدفوعة إلى خارج Rec.2020 ومُدوَّرة قليلاً (فكرة AgX). لذلك تنتقل الألوان الساطعة بسلاسة إلى الأبيض: الأحمر إلى البرتقالي ثم الأبيض، والأزرق إلى الأزرق السماوي.
  - ضغط النطاق قبل المنحنى وبعده يمنع القص الحاد.
  - "ثبات درجة اللون" في Oklab يعيد الظلال والدرجات المتوسطة إلى لون المشهد.
- **توازن الأبيض:**
  - هو تكيّف von Kries في فضاء CAT02 بين نقطتين على منحنى بلانك، بتقريب Krystek لعام 1985 في فضاء CIE 1960 uv.
  - تُقاس الحرارة بالمايرد لأنه متساوٍ إدراكياً، ويُقاس Tint بالـ Duv.
- **محرّك الألوان:**
  - يعمل في فضاء Oklab (Björn Ottosson، 2020).
  - كل العمليات على درجة اللون والتشبّع النسبي (C/L) ولوغاريتم الإضاءة، فيبقى المظهر نفسه عند أي تعريض.
  - تُطبَّق التعديلات كفرق، فلا تتأثّر الألوان التي لم تتغيّر بأخطاء الحساب.
- **أضواء الطابعة:** النقطة الواحدة 0.025 log E، أي 12 نقطة تقريباً لكل ستوب، وهي وحدة مختبرات الطباعة.
- **الهالة:**
  - في الفيلم الحقيقي يعبر الضوء الشديد طبقات المستحلب، وينعكس عن قاعدة الفيلم، فيعيد تعريض الطبقة الحساسة للأحمر. لهذا تظهر هالة حمراء أو برتقالية حول الأضواء.
  - النموذج هنا: عتبة ناعمة بالستوب، ونواة ذات ذيل طويل `w(q) = 1/(1+(q/0.3)²)²`، ومصدر مأخوذ أساساً من القناة الحمراء.
- **التوهّج:** نواة غاوسية (σ = نصف القطر ÷ 3) بلون محايد، تحاكي توهّج العدسة ومرشّحات الانتشار.
- **أخذ العينات:**
  - تُحسب الهالة والتوهّج بأخذ العينات بالأهمية على حلزون الزاوية الذهبية.
  - يُدار الحلزون عشوائياً لكل بكسل، ويتغيّر الدوران مع كل إطار.
  - لذلك يظهر الضجيج المتبقي ناعماً ومتحرّكاً كالحبيبات، لا خطوطاً ثابتة.
- **الحبيبات:**
  - ضجيج ناعم بتباين يساوي 1 (B-spline على شبكة)، مع دالة التجزئة lowbias32.
  - يُطبَّق ضرباً في التعريض، أي كتعديل للكثافة كما في الفيلم، ويكون أقوى في الدرجات المتوسطة.
  - هذا تقريب إجرائي سريع، وليس نموذج Newson الفيزيائي الكامل المذكور في المراجع للخلفية.
- **ترميزات العرض:**
  - BT.1886 (غاما 2.4)، وsRGB (IEC 61966-2-1)، وDCI-P3 D65 بغاما 2.6.
  - PQ (SMPTE ST 2084 / BT.2100)، وHLG (BT.2100 مع عكس OOTF).

---

## الأداء

العمليات لكل بكسل خفيفة. الجزء الثقيل هو الهالة والتوهّج: من 16 إلى 128 عينة لكل بكسل حسب Glow Quality، وللتوهّج ضعف ذلك.

- اعمل على Fast أو Normal، وصدّر على High أو Ultra.
- اضبط Halation Amount وBloom Amount على 0 لتعطيلهما تماماً وتوفير الوقت.
- فعّل Render Cache للعقدة إذا تقطّع العرض.

---

## حدود معروفة

- **يتطلّب DaVinci Resolve Studio.**
- **لم يُشغَّل داخل Resolve في بيئة التطوير.** تحقّقنا منه آلياً بترجمته إلى C وOpenCL وتشغيل 79 فحصاً عليه. لكن النسخة 1.0 رفضها فحص Resolve 19.1 للدالة الرئيسية، فأُصلح ذلك في 1.0.1 وأُضيف فحص يمنع تكراره. إن ظهر خطأ ترجمة في إصدار معيّن من Resolve، فنص الرسالة يكفي لإصلاحه.
- **تجمّد الحبيبات في الإطار الثابت:** لا يوفّر DCTL رقم الإطار، لذا تُشتق حركة الحبيبات من محتوى الصورة (16 بكسلاً من كل إطار). إذا كان الإطار ثابتاً تماماً، كصورة ثابتة أو إطار مجمّد، تتجمّد الحبيبات. الحل: حرّك Grain Seed بإطارات مفتاحية (Keyframes).
- **الألوان المشبعة جداً:** تحويل العرض "سينمائي"، فأكثر الألوان تشبّعاً لا تصل تماماً إلى أطراف نطاق الشاشة، وهذا مقصود لتجنّب القص الحاد. للرسوميات والألوان الصارخة استخدم وضع LMT مع تحويل الإخراج في Resolve.
- **وضع Rec.709 تقديري:** لا يُطبَّق فيه ضغط النطاق ولا ثبات درجة اللون ولا RGC، ليبقى قابلاً للعكس بدقة.
- **ضجيج التوهّج الكبير:** التوهّج بنصف قطر كبير من مصادر صغيرة جداً قد يظهر فيه ضجيج على Fast وNormal. استخدم High أو Ultra للتصدير.
- **قفزة F-Log:** في ثوابت F-Log المنشورة من Fujifilm قفزة صغيرة عند نقطة الانتقال بين الجزء الخطّي واللوغاريتمي (نحو 0.0009 خطّي). مصدرها المواصفة نفسها، وأثرها محصور في السواد العميق.
- **حدود وضع LMT:** إعدادات DRT لا تعمل، وألوان خريطة التعريض تقريبية، لأن تحويل الإخراج في المشروع يختلف عن تحويل العرض المدمج.
- **زوايا الألوان** بدرجات Oklab وليست درجات عجلة HSV (انظر [الجدول](#جدول-زوايا-الألوان)).

---

## التحقق والاختبارات

يحتوي مجلد `tools` على أدوات بناء الملف واختباره:

| الملف | الوظيفة |
|---|---|
| `derive_constants.py` | يشتق كل المصفوفات والثوابت من المصادر المنشورة، ويحتوي معادلات مرجعية مستقلة لكل منحنى. |
| `drt_prototype.py` | نموذج numpy لتحويل العرض، استُخدم لضبطه ثم لمقارنته. |
| `dctl_lint.py` | فاحص ثابت يتأكّد من: أحرف ASCII فقط، ولاحقة f لكل عدد عشري، وغياب double والمؤشرات والاستدعاء الذاتي، وعدم تعارض الأسماء مع دوال النظام، وألا تتجاوز الإعدادات 64، وتطابق ترتيب القوائم مع الثوابت. ويحاكي أيضاً فحص Resolve للدالة الرئيسية: كلمة transform في سطرها وحده، وتعليقات بلا علامات تنصيص، وعودة واحدة بالشكل `return make_float3(...)`. |
| `dctl2c.py` و`dctl_harness.c` و`harness.py` | تترجم الـ DCTL إلى C وOpenCL، وتبنيه بـ gcc (C99) وg++ (C++14، وهو قريب من لهجة Metal) وclang (OpenCL C 1.2 و2.0)، ويُعامَل كل تحذير كخطأ، ثم تشغّله من Python. |
| `run_tests.py` | 79 فحصاً رقمياً. |
| `scenes.py` و`render_previews.py` | مشاهد اصطناعية (كرات بإضاءة غروب، وشارع ليلي بالنيون، ولوحة اختبار)، وتوليد صور المعاينة بالـ DCTL نفسه. |

للتشغيل تحتاج Python 3 وnumpy وPillow وgcc/g++، أما clang فاختياري لفحص OpenCL:

```bash
cd DCTL/tools
python3 run_tests.py
```

```bash
python3 render_previews.py
```

```bash
python3 derive_constants.py
```

**أهم النتائج** (79 من 79 فحصاً ناجحة):

| الفحص | النتيجة |
|---|---|
| 14 منحنى لوغ مقابل معادلات المصنّعين | أقصى خطأ ترميز 2.4×10⁻⁷، وقيم الرمادي 18٪ مطابقة للمنشورة |
| مصفوفات الكاميرات إلى DWG | أقصى خطأ نسبي 2.1×10⁻⁶ |
| الإعدادات المحايدة تعطي تحويل فضاء لوني نقياً | أقصى خطأ نسبي 1.2×10⁻⁴ |
| الرمادي 18٪ على Rec.709 | 10.013 نِت (القيمة 0.3833) |
| HDR بذروة 1000 نِت | الرمادي 14.67 نِت، ولا قيمة فوق الذروة |
| تحويل العرض مقابل النموذج المرجعي | 1.1×10⁻⁶ |
| Rec.709 ثم العكس ثم التحويل (729 لوناً) | أقصى خطأ 6.8×10⁻⁵ |
| قيم NaN وInf والقيم المتطرفة في 16×12 تركيبة إدخال وإخراج | مخرجات سليمة، وصفر قراءات خارج حدود الصورة |
| الحبيبات | متوسط 0، وتباين 1، و0.12 ستوب RMS عند الشدّة 1 |
| خريطة التعريض في وضع LMT | نفس ألوان مخرج Rec.709 (خطأ 8.6×10⁻⁷) |
| الميزات الإبداعية (الهالة، والتعتيم، والأشرطة، والمظاهر العشرة) | ناجحة كلها |

---

## المراجع

### Blackmagic Design وDaVinci Resolve

- [DaVinci Wide Gamut Intermediate: Information Note (PDF)](https://documents.blackmagicdesign.com/at/InformationNotes/DaVinci_Resolve_17_Wide_Gamut_Intermediate.pdf)
- [DaVinci Resolve 17 Colorist Guide (PDF)](https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-17-Colorist-Guide.pdf)
- وثيقة DCTL الرسمية: تأتي مع البرنامج في مجلد `Developer/DaVinciCTL`، ويمكن الوصول إليها من Help → Documentation → Developer.
- [Blackmagic Film Generation 5: colour-science](https://colour.readthedocs.io/en/latest/_modules/colour/models/rgb/transfer_functions/blackmagic_design.html)
- [DCTL UI parameters: Mixing Light](https://mixinglight.com/color-grading-tutorials/dctl-part-8-refining-ui)
- [DCTL not showing in DaVinci Resolve: DaVinci Resolve Club](https://davinciresolveclub.com/dctl-not-showing-davinci-resolve/)
- [Blackmagic Forum: DCTL OFX plugin does not refresh list](https://forum.blackmagicdesign.com/viewtopic.php?p=738370)

### الكاميرات

- **ARRI:**
  - [ALEXA Log C Curve in VFX (LogC3)](https://www.arri.com/resource/blob/31918/66f56e6abb6e5b6553929edf9aa7483e/2017-03-alexa-logc-curve-in-vfx-data.pdf)
  - [ARRI LogC4 Specification](https://www.arri.com/resource/blob/278790/bea879ac0d041a925bed27a096ab3ec2/2022-05-arri-logc4-specification-data.pdf)
  - [ARRI Log C](https://www.arri.com/log-c)
- **Sony:**
  - [S-Gamut3.Cine/S-Log3 and S-Gamut3/S-Log3 Technical Summary (نسخة مستضافة)](https://wikis.utexas.edu/download/attachments/148027475/Sony_Gamut_S-Log3.pdf?api=v2)
  - [Sony support: S-Gamut](https://www.sony.ca/en/electronics/support/articles/00145905)
- **Panasonic:** [V-Log/V-Gamut Reference Manual](https://resource.holdan.co.uk/Panasonic/specs/Panasonic_VARICAM_V-Log_V-Gamut.pdf)
- **Canon:** [Canon Log Gamma Curves (white paper)](https://www.usa.canon.com/content/dam/canon-assets/white-papers/pro/white-paper-canon-log-gamma-curves.pdf)
- **RED:**
  - [White paper on REDWideGamutRGB and Log3G10](https://www.red.com/download/white-paper-on-redwidegamutrgb-and-log3g10)
  - [IPP2 Overview](https://support.red.com/hc/en-us/articles/115004913827-IPP2-Overview)
- **Fujifilm:**
  - [Technical data (F-Log / F-Log2)](https://www.fujifilm-x.com/en-gb/support/download/technical-data/)
  - [LUT downloads](https://fujifilm-x.com/support/download/lut/?lang=en-gb)
- **DJI:** [Downloads (D-Log / D-Gamut white paper)](https://www.dji.com/downloads/products/zenmuse-x7)
- **Apple:** [Apple Log: colour-science](https://colour.readthedocs.io/en/latest/_modules/colour/models/rgb/transfer_functions/apple_log_profile.html)

### ACES

- [ACEScct](https://docs.acescentral.com/encodings/acescct/)
- [Reference Gamut Compression: Specification](https://docs.acescentral.com/rgc/specification/)
- [Reference Gamut Compression: Implementation guide](https://docs.acescentral.com/rgc/guides/rgc-implementation/)
- [ACES 2.0 Output Transform: Tone mapping](https://docs.acescentral.com/system-components/output-transforms/technical-details/tone-mapping/)
- [ACES Central: Output Transform Tone Scale](https://community.acescentral.com/t/output-transform-tone-scale/3498)
- [ACES Central: Per-channel display transform with wider rendering gamut](https://community.acescentral.com/t/per-channel-display-transform-with-wider-rendering-gamut/3768)

### تحويلات العرض

- [OpenDRT (Jed Smith)](https://github.com/jedypod/open-display-transform)
- [AgX (Troy Sobotka), Blender Artists](https://blenderartists.org/t/agx-current-versions-updates/1455818)

### علم الألوان

- [Oklab (Björn Ottosson)](https://bottosson.github.io/posts/oklab/)
- [Oklab color space (Wikipedia)](https://en.wikipedia.org/wiki/Oklab_color_space)
- [CIECAM02 / CAT02 (Wikipedia)](https://en.wikipedia.org/wiki/CIECAM02)
- [Planckian locus (Wikipedia)](https://en.wikipedia.org/wiki/Planckian_locus)
- [Krystek 1985: colour-science](https://colour.readthedocs.io/en/latest/_modules/colour/temperature/krystek1985.html)
- [ColorChecker reference data: BabelColor](https://www.babelcolor.com/colorchecker.htm)

### معايير ITU

- [ITU-R BT.2100 (PQ / HLG)](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.2100-3-202502-I!!PDF-E.pdf)
- [ITU-R BT.2390 (HDR report)](https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-BT.2390-8-2020-PDF-E.pdf)
- [ITU-R BT.1886](https://www.itu.int/rec/R-REC-BT.1886/en)

### الفيلم والطباعة

- [Printer point (Wikipedia)](https://en.wikipedia.org/wiki/Printer_point)
- [Kodak: Additive and Subtractive Printing on Motion Picture Film](https://www.kodak.com/content/products-brochures/Film/Additive-and-Subtractive-Printing-on-Motion-Picture-Film-tib5207.pdf)
- [Kodak H-61: Set Up an Electronic Color Analyzer and Printing Control](https://www.kodak.com/content/products-brochures/Film/Set-Up-an-Electronic-Color-Analyzer-and-Printing-Control-H-61.pdf)
- [Kodak H-61b: LAD for KODAK VISION Color Print Film](https://www.kodak.com/content/products-brochures/Film/LAD-for-KODAK-VISION-Color-Print-Film-H-61b.pdf)
- [Anti-halation backing (Wikipedia)](https://en.wikipedia.org/wiki/Anti-halation_backing)
- [Newson et al., Realistic Film Grain Rendering (IPOL 2017)](https://www.ipol.im/pub/art/2017/192/)

### الضجيج والعينات

- [Prospecting for Hash Functions / lowbias32 (Chris Wellons)](https://nullprogram.com/blog/2018/07/31/)

---

## سجل التغييرات

- **1.0.1:** إصلاح رسالة `DCTL Build Error: main DCTL function's return value must be float3` التي ظهرت في Resolve 19.1 وما بعده. الصورة الناتجة لم تتغيّر.
- **1.0:** الإصدار الأول.

---

## الترخيص

مجاني للاستخدام والتعديل والمشاركة.

</div>
