# SaaSFlow

<div dir="rtl">

**أدوات موشن مجانية لأفتر إفكتس: للتطبيقات والواجهات والنصوص العربية، والحين لكل شغل الموشن جرافيك.**

لوحة (Panel) لأفتر إفكتس فيها **195 أداة في 60 قسم** تحت 15 مجموعة. كل أداة لها **معاينة حية** داخل اللوحة تتحرك على طول، و**ربط مباشر** مع الكومب: بعد ما تطبّق الأداة، أي تعديل في اللوحة يتحدّث على الطبقة فورًا.

- مجانية بالكامل للجميع: بدون ترخيص ولا تفعيل ولا حساب.
- ملف واحد للويندوز والماك.
- الواجهة بالعربي والإنجليزي (زر «ع / EN»)، ووضع داكن وفاتح.
- مصممة للنص العربي: الحروف تبقى متصلة في المعاينة، واتجاه الحركة يتبع اتجاه النص تلقائيًا (من اليمين لليسار).
- كل أداة تبني تعابير (Expressions) وعناصر تحكم في Effect Controls، فملف المشروع يشتغل عند أي شخص حتى لو ما عنده الإضافة.

</div>

![SaaSFlow panel](docs/panel.png)

<div dir="rtl">

## الجديد في 2.1.1

من تقرير الفحص الشامل الأول: 196 حالة، مع صورة لكل أداة من جهازك.

- **Bloom (التوهج الواسع):** لم يظهر له أي أثر، وقياسات أفتر إفكتس كانت مطابقة للمشهد من غيره. السبب أن توهجه كان في وضع On Top، وفيه تبقى الطبقة فوق توهجها، فيختفي التوهج تحت أي صورة معتمة. الآن يظهر التوهج فوق الصورة ما دام يتوهج، ولا يضيف شيئًا وهو صفر. والإصلاح نفسه في شاشة CRT قديمة، وانتقال الفلاش، والاهتزاز مع الفلاش. في 2.0.9 كتبنا أن On Top يُظهر توهج طبقات التعديل، والفحص بيّن العكس.
- **الأحجام بالبكسل تتبع حجم التركيبة:** قيم الأدوات بالبكسل مضبوطة لتركيبة ضلعها الأقصر 1080، فظهرت على تركيبتك (2160×3840) بنصف الحجم. من الأمثلة: أشرطة التقدم والتحميل، والقصاصات واللمعات، وقوة الاهتزاز، والمغناطيس، ومنطقة التمويه المتتبَّعة. اللوحة الآن تضرب هذه القيم في (الضلع الأقصر ÷ 1080) وتعرض البكسلات الحقيقية، وكذلك حدود المنزلقات. وتحفظ القيم بمقياس 1080، فإذا فتحت تركيبة بحجم آخر تتغير معها. وصار حجم 100% لمؤشر الفأرة مناسبًا لأي تركيبة.
- **الفحص نفسه (self check 10):**
  - **الأصوات:** فشلت 19 حالة صوت. حين يحمّل أفتر إفكتس سكربت الإضافة من اللوحة لا يعرف مكانها، فلم يجد الأصوات المدمجة. الآن تخبره اللوحة بالمكان، وفي أول التقرير سطر يقول هل وُجدت الأصوات. ويستعمل الفحص أصواتًا أطول (كتابة، وصوت متصاعد) تغطي لحظات القياس.
  - **توزيع المفاتيح والمفاتيح العشوائية:** وجدت الأداتان المفاتيح المحددة في طبقة واحدة من ثلاث، لأن إنشاء طبقة جديدة يلغي تحديد مفاتيح الطبقات الأخرى. الآن ينشئ الفحص الطبقات أولًا، ثم يضع المفاتيح ويحددها، ويعيد تحديدها قبل تشغيل الأداة.
  - **التصدير إلى بريمير والتحكم الرئيسي:** توقف الفحص فيهما برسالة Object is invalid، لأن الأداة تستبدل التركيبة أو تنقل النص إلى تركيبة فرعية. الآن يجدهما الفحص من جديد ويكمل. وأي خطأ أثناء القياس يُكتب في سطر الأداة ولا يوقف الفحص.
  - **لحظات الصور:** أدوات المفاتيح تُصوَّر بعد المفتاح الأول وبعد الأوسط وبعد الأخير (0.8 و2.15 و4.6 ثانية)، فيظهر الارتداد والتجاوز والتكرار والذهاب والعودة. وطيّ الصفحة يُصوَّر في آخر الطبقة، حيث يحدث.
  - **مشاهد أوضح:** الحركات على نص مشكول، والأرقام العربية على نص فيه أرقام، واللمعة على نص ملوّن، والزجاج فوق خلفية. والظلال على خلايا فاتحة، وكاميرات 3D أمام خلفية بعيدة، وأثر الحركة على حركة سريعة، والتشويش برشقات متقاربة.
  - **النغمة ومكتبة الأصوات ومصمم الأصوات:** تُفحص بلا صورة لأنها صوت فقط، ويكتب التقرير الصوت الذي أضافته كل منها.
  - **«لا يظهر شيء»:** لم يعد يظهر خطأً مع الأشياء الصغيرة في إطار كبير، مثل المحمّل والقصاصات واللمعات والسهم والبالون.
  - **قياس جديد:** وضع التوهج على مربع معتم بالقيم الثلاث، لنتأكد من إصلاح Bloom على جهازك.
- **اختبارات جديدة:** صار المحاكي يتصرف مثل أفتر إفكتس في تحديد الطبقات والمفاتيح، ويُبطل الكائنات التي تستبدلها الأوامر. وعليه فشل الإصدار السابق في توزيع المفاتيح كما فشل عندك، ونجح هذا الإصدار. واختبار جديد يتأكد أن توهج طبقات التعديل يظهر فوق الصورة ما دام يتوهج.

## الجديد في 2.1.0

- **فحص شامل لكل الأدوات:** «فحص الأدوات» (أدوات مساعدة › الفحص والتشخيص) يجرّب الآن كل أدوات اللوحة الـ195، أو مجموعة واحدة، أو الفحص السريع (11 أداة). تُجرَّب كل أداة في تركيبة اختبار بمقاس تركيبتك ومعدّل إطاراتها، فيها ما تحتاجه الأداة: نص عربي وإنجليزي، أو بطاقات، أو مفاتيح محددة، أو صوت، أو فيديو تجريبي عليه بيانات تتبع، أو تركيبة فارغة.
- **لكل أداة سطر وصورة:** في التقرير سطر لكل أداة: سليمة أو فيها تنبيه أو فشلت، وما أضافته من طبقات ومؤثرات ومفاتيح، وأخطاء التعابير إن وُجدت، وقياسات البكسلات من أفتر إفكتس نفسه. وتُحفظ لكل أداة صورة في ثلاث لحظات، وتُجمع صور كل مجموعة في لوحات (12 أداة في اللوحة).
- **أين النتائج:** في Documents/SaaSFlow/Check/‹التاريخ والوقت›: ملف report.txt، ومجلد sheets للوحات، ومجلد tools لصورة كل أداة. وتركيبات الاختبار في مجلد «SaaSFlow Check» داخل المشروع، ويحذفها زر «احذف تركيبات الفحص».
- **تركيبتك لا تُلمس:** الأدوات التي تعتمد على أوامر أفتر إفكتس (التتبع، وتحويل الصوت إلى مفاتيح) لا تعمل إلا بعد التأكد أن تركيبة الاختبار هي المفتوحة في العارض. والتصدير لا يفتح نوافذ ولا يبدأ رندر، والملفات التي يكتبها تُحذف بعد التأكد منها. وفي آخر التقرير سطر يؤكد أن تركيبتك بقيت كما هي.
- **إصلاح: 35 أداة كانت مخفية في الشاشة الرئيسية.** منذ 2.0 كانت مجموعات الحركة والكاميرا والانتقالات تظهر فارغة، ولا تصل إلى أدواتها إلا بالبحث. الآن تظهر كل الأدوات.
- **اختبارات جديدة:** الفحص الشامل يمرّ على كل الأدوات في المحاكي، واختبار يتأكد أن لكل أداة مكانًا في الشاشة الرئيسية.

## الجديد في 2.0.9

من تقرير الفحص السابع. كل الحالات الإحدى عشرة صارت تعمل في أفتر إفكتس الحقيقي: الظل الساقط على الأرض ويميل إلى اليسار، والحدّ الخارجي يتوهج.

- **التدرج الاحترافي:** ظهرت حول النص هالة سوداء خفيفة حتى والإشعاع صفر. السبب أن مؤثر Glow في وضع Behind، وهو وضعه الافتراضي في أفتر إفكتس، يُبقي انتشار التوهج حول الطبقة مهما كانت قوته. لذلك صار التوهج الذي قوته صفر هالةً سوداء. الإشعاع الآن في وضع On Top: لا يضيف شيئًا وهو صفر، وإذا رفعته أضاف ضوءًا فوق النص وحوله. المعاينة تعرضه بالطريقة نفسها.
- **النمط نفسه في أدوات أخرى:** صار التوهج في وضع On Top في شاشة CRT قديمة، وانتقال الفلاش، وسحب التركيز، والذوبان بالبلور، واللمعات، والفقاعة السائلة، وشبكة المنظور. في CRT والفلاش، وهما طبقتا تعديل، كان التوهج مختفيًا تحت الصورة، والآن يظهر.
- **التوهج:** الطبقات غير المستعملة لا ترسم شيئًا الآن، وكذلك كل الطبقات حين تطفئ الأداة.
- **اختبار جديد:** يمرّ على كل الأدوات ويتأكد ألا يبقى أي توهج في وضع Behind وقوته صفر.
- **الفحص (self check 8):** يقيس التدرج الاحترافي مرة ثانية والإشعاع 60، ليتأكد أن الضوء يظهر حول النص بلا هالة داكنة.

## الجديد في 2.0.8

من تقرير الفحص الخامس (الانعكاس والانعكاس على الماء والزجاج السائل صارت تعمل في أفتر إفكتس الحقيقي، وسطر الوحدات أكّد سبب Fill):

- **الظل الساقط:** كان يظهر شريطًا مائلًا يرتفع فوق النص بدل أن يمتد على الأرض. السبب أن مؤثر Transform في أفتر إفكتس يحرّك النقاط للأعلى والأسفل، لا للجانبين، حين تكون Skew Axis صفرًا. الآن يُمال الظل حول المحور 90 حين يُقلب للأعلى أو للأسفل، فيبقى على الأرض. والزاوية الموجبة تميله إلى اليسار كما في المعاينة. وعلى الصور والفيديو يُحسب الميل قبل قلب الطبقة، فيميل بالقدر نفسه.
- **الظل والنيون والتوهج:** أكّد سطر الوحدات أن شفافية Drop Shadow وعتبة Glow وحدتهما في السكربت 0 إلى 255، وفي التعبيرات 0 إلى 100. فحص الوحدات الذي أضفناه في 2.0.7 يصحّح ذلك، فتصل القيمة التي تختارها كما هي ولا تتشبّع عند 100%.
- **المعاينة:** مصدر الضوء في معاينة الظل الساقط صار في الجهة المعاكسة لميل الظل.
- **الزجاج السائل:** شفافية النص الظاهر خلف الزجاج تمر هي أيضًا بفحص الوحدات.
- **الفحص (self check 7):** يعرض زاوية ميل الظل ومحوره، وكمية الظل بعد طرفي النص يمينًا ويسارًا. ويجرّب الحدّ الخارجي والتوهج شغّال، ويضيف شفافية مؤثر Transform إلى سطر الوحدات.

## الجديد في 2.0.7

من تقرير الفحص الرابع (حين أطفأ الفحص كل مؤثر وحده ظهر السبب):

- **الانعكاس، الانعكاس على الماء، الظل الساقط:** السبب مؤثر Fill. خانة Opacity فيه تتحكم بشفافية الطبقة كلها، لا بقوة اللون فقط. وتشير أرقام التقرير إلى أن قيمتنا كانت تصل إلى أفتر إفكتس أصغر بمئة مرة، لأن الوحدة في السكربت 0 إلى 1 وفي التعبيرات 0 إلى 100. لذلك اختفت النسخة كلها، حتى في الانعكاس العادي الذي لا لون فيه. الآن يلوّنها مؤثر Tint بلون واحد على طرفيه، وكميته تُحسب من قيمته الافتراضية 100%.
- **الزجاج السائل:** السبب نفسه. مؤثر Fill على طبقة الجسم (طبقة تعديل) كان يقصّ الحروف من المشهد، فتظهر سوداء. الآن يلوّن الزجاجَ مؤثر Tint.
- **اهتزاز مع فلاش، انتقال الفلاش، تمويه متتبَّع (وضع الشريط):** كانت تضع Fill بالطريقة نفسها على طبقة تعديل، فيفرغ الكادر بين الومضات أو مكان الشريط. صارت تستخدم Tint أيضًا.
- **النسب المئوية في كل الأدوات:** قبل أن تكتب الأداة نسبة في مؤثر، تتأكد من الوحدة التي تقرأ بها التعبيرات هذه النسبة، فتصل القيمة صحيحة أيًّا كانت الوحدة.
- **الفحص (self check 6):** سطر جديد في التقرير يعرض الوحدات التي يستخدمها أفتر إفكتس عندك لأربع نسب مئوية، لنتأكد من التشخيص.

## الجديد في 2.0.6

من تقرير الفحص الثالث (التدرج الاحترافي وأشعة الضوء والشبكة صارت تعمل في أفتر إفكتس الحقيقي):

- **الانعكاس والانعكاس على الماء والظل الساقط:** النسخة كانت تظهر حين يعمل مؤثر القلب وحده، وتختفي حين يأتي بعده Fill وBlur، لأن أفتر إفكتس لا يطبّق هذه المؤثرات إلا داخل صندوق النص الأصلي. الآن مؤثر القلب هو آخر مؤثر على النسخة: تعمل المؤثرات الأخرى والنسخة في مكان النص، ثم تُقلب النتيجة.
- **الزجاج السائل:** طبقة الجسم كانت تمسح ما تحت الحروف، فيظهر السطح الأسود. نقلنا اللمعة (CC Light Sweep) من الجسم إلى السطح، وتركنا خيار Light Reception على قيمة أفتر إفكتس الافتراضية (وكذلك في الكروم). والفحص يطفئ مؤثرات الجسم واحدًا تلو الآخر، حتى نعرف السبب بالضبط إن بقيت المشكلة.
- **قوائم الاختيار:** في أفتر إفكتس 2027 تتحول Dropdown Menu Control إلى مؤثر من نوع Pseudo. صارت تُعامل كأداة تحكم، فتتبع نسخ الانعكاس والزجاج قوائم الطبقة الأصلية.
- **أشعة الضوء:** يُضاف Grow Bounds باسمه في 2027 أولًا (Red Giant GrowBounds).
- **الفحص:** تحت خلفية الزجاج المخططة طبقة معتمة، وكل مؤثر على النسخة المقلوبة يُطفأ وحده.

## الجديد في 2.0.5

من تقرير الفحص الثاني (أرقام التشخيص حددت الأسباب):

- **الانعكاس والانعكاس على الماء والظل الساقط:** النسخة كانت تظهر والمؤثرات مطفأة وتختفي وهي شغالة. أفتر إفكتس ما يرسم شيئًا من نسخة نص مقلوبة بحجم سالب وعليها مؤثرات. الآن النسخة تبقى بحجمها العادي، ومؤثر Transform هو اللي يقلبها، ويلف معها إذا كانت الطبقة مائلة.
- **التدرج الاحترافي:** مؤثر 4-Color Gradient كان يفرغ الطبقة وهو على شفافية 0. الآن ما يُضاف إلا في شكل «Four Corners»، وتغيير الشكل يعيد بناء الأداة.
- **الزجاج السائل:** الطبقة اللي كانت قناع الزجاج فقدت وضع Screen فطلعت الحروف سوداء. القناع صار نسخة مخفية مستقلة، والسطح يبقى Screen.
- **الفحص:** تشخيص لكل مؤثر في التدرج والأشعة، ولكل طبقة في الزجاج. وصف الشبكة يُقاس في مكانه الصحيح (الشبكة كانت تعمل).

## الجديد في 2.0.4

مبني على تقرير الفحص من أفتر إفكتس 2027 الحقيقي:

- **التدرج الاحترافي والتدرج وخريطة التدرج والكروم:** النص كان يختفي تمامًا. السبب: مؤثر Set Matte كان يأخذ القناع من النص نفسه، لكن أفتر إفكتس يطبّق مؤثرات النص والأشكال بعد وضعها في التركيبة، فيقع القناع في مكان آخر. الآن لا يُستعمل على النصوص والأشكال، والتدرج يبقى داخل الحروف.
- **أشعة الضوء:** كانت تنقص عند حدود النص. أضفنا قبلها مؤثر Grow Bounds حتى تمتد في التركيبة كلها.
- **الانعكاس والانعكاس على الماء والظل الساقط:** قناع التلاشي صار في وضع Add بدل Intersect حين يكون وحده على النسخة. والفحص يقيس الآن النسخة وأجزاؤها مطفأة واحدًا تلو الآخر، فيظهر بالضبط ما الذي يخفيها إن بقيت مخفية.
- **الفحص:** خلفية مخططة خلف الزجاج السائل حتى يظهر الانكسار، والشبكة تُقاس عند 4.5 ثانية بعد اكتمال البناء.

## الجديد في 2.0.3

- **فحص الأدوات أدق:** كل أداة في تركيبة خاصة، والقياس من البكسلات المرسومة فعلًا (الصندوق، تحت النص، حوله، وبعيدًا عنه). كل التعابير تُفحص في عدة أوقات، وتُحفظ صورة PNG لكل حالة في Documents/SaaSFlow/Check. تركيبات الفحص تبقى في مجلد «SaaSFlow Check» داخل المشروع للمعاينة.

## الجديد في 2.0.2

- **زر كيفريم بجانب كل إعداد:** معين (◆) بجانب كل سلايدر وزاوية ولون ومفتاح في كل أداة. اضغطه لإضافة كيفريم عند مؤشر الوقت، ومرة ثانية لحذفه، والأسهم تنقلك للكيفريم السابق والتالي، والزر الأيمن يحذف كل كيفريمات الإعداد. بعد أول كيفريم، أي تعديل من اللوحة يضيف كيفريم عند المؤشر (مثل أفتر إفكتس). والكيفريمات تبقى إذا أعدت تطبيق الأداة.
- **فحص الأدوات (الأدوات المساعدة › الفحص والتشخيص):** يجرّب الانعكاسات والظلال والحد والزجاج والأشعة والتدرج والتوهج والشبكة على تركيبة اختبار بمقاس تركيبتك، ويقيس أفتر إفكتس نفسه موقع كل جزء وكم يظهر منه، ويعطيك تقريرًا تنسخه وترسله.
- **بناء الشبكة:** إعادة كتابة جزء ترتيب الظهور الذي كان يعطي «Internal error» على السطر 59. ومفاتيح الشبكة اليدوية صارت تقرّب الكاميرا تلقائيًا (كان التقريب 0 فما يظهر أي انتقال). تحريك الـ Null يحرك الشبكة كلها، وهذا مقصود.
- **الحد الخارجي:** التوهج أقوى بمرتين، يصل إلى 500%، ومعه «حجم التوهج».
- **الزجاج السائل:** خيار «ظهور الطبقة عبر الزجاج» (30%) عشان يبان الزجاج على الخلفيات السادة والنصوص الرفيعة، وحواف ولون أقوى.
- **التدرج الاحترافي:** النص ما يختفي بعد التطبيق.

## الجديد في 2.0.1

إصلاحات من تجربة حقيقية على طبقات النص:

- **التأثيرات على النصوص والأشكال:** أشعة الضوء واللمعة والتضخيم والدوامة والمرآة وعين السمكة واللف الدائري والتموج صارت في مكانها على النص، بدل ما تنحسب من زاوية الكومب.
- **الانعكاس والانعكاس على الماء والظل الساقط والظل الطويل والحد الخارجي والزجاج السائل:** النسخة صارت فوق الطبقة بالضبط (كانت تطلع من زاوية الكومب)، والحد الخارجي صار يظهر.
- **أخطاء «dimension»:** انحلت في التدرج الاحترافي والكروم وخريطة التدرج والتلوين السينمائي وأشعة الضوء. والتدرج صار يبقى داخل شكل الطبقة بدل ما يغطي الكومب كله.
- **خريطة التدرج:** على نص بلون واحد تمد الألوان على عرضه (خيار «التلوين حسب» و«اتجاه التدرج»).
- **دوران الألوان:** النص الأبيض أو الرمادي يتلوّن أولًا باللون الأساسي عشان يكون فيه لون يدور.
- **إبراز لون واحد والبوستر:** تنبيه إذا الطبقة بلون واحد، والمعاينة على صورة.
- **حبيبات الفيلم وVHS وشاشة CRT:** إذا حددت طبقة، التأثير يبقى عليها بس.
- **بناء الشبكة:** انحل خطأ التعبير. ومفاتيح الشبكة والكاروسيل اليدوية تلقى الشبكة حتى لو ما حددت الـ Null.
- **التمرير (Hover):** وضع جديد «تلقائي بالوقت» يدخل ويثبت ويطلع بنفسه بدون مؤشر.
- **الكتابة:** اللوحة ما تكلم أفتر إفكتس وأنت تكتب في الكومب، وما تكتب فوق اللي تكتبه في حقول اللوحة.
- **استوديو المنحنيات:** الجراف أصغر ويبان كامل.
- **الرندر السريع:** يفتح نافذة Render Queue، ومنها توقف الرندر أو توقفه مؤقتًا.
- **مؤشر الوقت والطبقات المقصوصة:** كل أداة انجربت على طبقات تبدأ في نص التايملاين، مزحوحة أو مقصوصة، ومؤشر الوقت في أماكن مختلفة. وأداة التشتيت صارت تعطي نفس التوزيع لنفس البذرة.

## الجديد في 2.0

من 35 أداة إلى **195 أداة**، والأقسام صارت مجموعات وأقسام فرعية (60 قسم) مع بحث شامل.

- **توهّج حقيقي** (المظهر ‹ التوهج والإضاءة): توهّج من عدة طبقات تتحكم بكل وحدة منها، مع البلوم وأشعة الضوء ووهج العدسة.
- **قسم كامل للتتبع:** تتبع الكاميرا 3D وتتبع النقاط وتثبيت الفيديو، كلها بأدوات أفتر إفكتس نفسها لكن تضبطها من اللوحة. وبعدها أدوات تستخدم بيانات التتبع: الربط بالتتبع، Null للتتبع، استبدال الشاشة، القفل على نقطة، وتمويه متتبَّع.
- **قسم الكيفريمات:** «استوديو المنحنيات» يعدّل منحنى الكيفريمات المحددة في التايملاين بمنحنى بيزيه تسحبه بالماوس، مع منحنيات جاهزة وحفظ منحنياتك. ومعه منحنيات رياضية، ومفاتيح فيزيائية (تجاوز، ارتداد، زنبرك، مط وانضغاط)، وأدوات توقيت (تمديد، عكس، ذهاب وعودة، تتابع، محاذاة، عشوائية، ستوب موشن) وأدوات مساعدة (تكرار، تحويل لمفاتيح، تقليل المفاتيح، نوع المفاتيح).
- **قسم الصوت:** مكتبة أصوات أصلية مع SaaSFlow، أو اربط مجلد أصواتك. بحث داخلي ومعاينة حية بموجات حقيقية، وتضيف الصوت عند مؤشر الوقت أو بداية الطبقات أو على علاماتها. ومعها مصمم أصوات يولّد أصوات جديدة، و12 مؤثر صوتي بإعدادات جاهزة (Reverb، Echo، صوت الراديو، الكتم، EQ، العكس، الكورس، الترعيد، التلاشي، التلاشي المتداخل، التوجيه، السرعة)، وأدوات تتفاعل مع الصوت.
- **قسم اهتزاز الكاميرا:** اهتزاز يبدأ تدريجي ويوصل أقوى شي في النص ثم يهدأ، أو ثابت طول المدة، بعشوائية حقيقية. مع إعدادات جاهزة: كاميرا محمولة، زلزال، ضربة، اهتزاز مع فلاش، اهتزاز مع تأثير العدسة، واهتزاز على الإيقاع.
- **الزجاج السائل:** الطبقة تصير زجاج حقيقي يكسر اللي خلفه، مع الضباب وتشتت الألوان واللون والحواف المضيئة واللمعة والحركة السائلة. يشتغل على الطبقات 3D مع الكاميرا.
- **الطبقات ثلاثية الأبعاد:** كل أدوات الحركة والمظهر والنصوص والشبكات اللي تنطبق على طبقة مجرّبة على طبقات 3D تحت كاميرا، وعلى الطبقات المربوطة بـ Parent وطبقات الموقع المنفصل.
- **ترتيب التأثيرات:** رتّب التأثيرات على الطبقة. مثلًا حط التوهج فوق الظل عشان يتوهج النص بس، مو ظله.
- **الانعكاس:** انعكاس كامل للطبقة أو ظل أسود بس أو ملوّن، وتتحكم بالجهة وطول التلاشي والمسافة والتمدد والميلان والبلور. ومعه انعكاس على الماء.
- **بناء الشبكات داخل قسم الكاروسيل:** رتّب الطبقات في شبكة وخل كاميرا افتراضية تتنقل بين خلاياها، مع تكبير وتعتيم وبلور للتركيز وميلان 3D وجدار منحني. ومعها **كيفريمات يدوية** للكاروسيل وللشبكة، وتخطيطات دائرية وتبعثر ورزمة.
- **بريمير برو عن طريق قوالب MOGRT:** أداة «تصدير إلى بريمير» تحفظ الكومب كقالب ‎.mogrt، ونصوصه وعناصر تحكم SaaSFlow تتعدل داخل بريمير. (التفاصيل تحت.)
- **التدرج الاحترافي:** حتى خمس ألوان بأربع أشكال (خطي، دائري، منعكس، أربع زوايا) مع الحركة ودوران الألوان والحبيبات والإشعاع الناعم، ويشتغل على 3D.
- **تحريك النصوص:** محرّك نص احترافي تبني فيه حركتك (إزاحة X وY وZ، تكبير، دوران، قلب 3D للحروف، شفافية، بلور، تباعد، ميلان، لون)، وموجة النص، وعنوان سينمائي، ونص مشفّر، وتبديل الكلمات، ومؤقت، وكشف النص، والتظليل والخط تحت والإطار، وأدوات للخط العربي: الكشيدة والحركات والأرقام العربية.
- **وأقسام جديدة كاملة:** الفيزياء، والانتقالات (الضوء والبلور و3D)، والمظهر (الظلال، الخامات، الأنماط الفنية، البلور، التشويه، المرايا)، وعناصر الواجهات، والمولّدات (انفجارات، خلفيات، تعليقات توضيحية، أشكال)، والبيانات (مخططات وإنفوجرافيك)، والمجسمات والمشاهد ثلاثية الأبعاد، والتصدير (رندر سريع، حفظ لقطة، مقاسات السوشال، ستايلاتي).

## التثبيت

**ملف واحد للويندوز والماك:** [`dist/SaaSFlow-2.1.1.zip`](dist/SaaSFlow-2.1.1.zip). فيه نفس اللوحة، ومعها ملف تثبيت لكل نظام.

**ويندوز**

1. فكّ ضغط الملف كامل.
2. اقفل أفتر إفكتس، ثم شغّل `Install-Windows.bat` (دبل كليك).
3. افتح أفتر إفكتس، ومن القائمة: **Window ‹ Extensions ‹ SaaSFlow**.

**ماك (Intel و Apple Silicon)**

1. دبل كليك على الملف عشان ينفك الضغط.
2. اقفل أفتر إفكتس، ثم دبل كليك على `Install-macOS.command`.
3. إذا قال الماك إنه ما قدر يتحقق من الملف (macOS 15 وأحدث): اضغط **Done**، وروح **System Settings ‹ Privacy & Security**، انزل تحت واضغط **Open Anyway** ثم **Open**. (في macOS 14 وأقدم: كليك يمين على الملف ‹ **Open**.)
4. إذا سألك الماك تسمح لـ Terminal يفتح مجلد التنزيلات (Downloads)، اضغط **Allow**.
5. افتح أفتر إفكتس، ومن القائمة: **Window ‹ Extensions ‹ SaaSFlow**.

طريقة بدون أي تحذير: افتح **Terminal**، اكتب `bash` ومسافة، اسحب ملف `Install-macOS.command` داخل النافذة، واضغط Return.

**التحديث من نسخة سابقة:** نفس الخطوات. ملف التثبيت يستبدل النسخة القديمة، والطبقات اللي حرّكتها بالنسخ القديمة تبقى شغالة.

**يدويًا:**

- ويندوز: انسخ مجلد `com.saasflow.ae` إلى `%APPDATA%\Adobe\CEP\extensions\`، وأضف القيمة `PlayerDebugMode` = `1` (نوع String) في `HKEY_CURRENT_USER\Software\Adobe\CSXS.12` (وكرّرها لأرقام CSXS القريبة مثل 11 و13).
- ماك: انسخ مجلد `com.saasflow.ae` إلى `~/Library/Application Support/Adobe/CEP/extensions/` (في Finder: Go ‹ Go to Folder)، وشغّل في Terminal الأمر `defaults write com.adobe.CSXS.12 PlayerDebugMode 1` (وكرّره لـ 11 و13).

المتطلبات: أفتر إفكتس 2022 أو أحدث، على ويندوز أو ماك (Intel أو Apple Silicon).

## طريقة الاستخدام

1. حدّد طبقة أو أكثر في التايملاين (أدوات المولّدات والبيانات و3D ما تحتاج تحديد).
2. اختر مجموعة من الشريط اللي فوق، وتطلع لك أقسامها وأدواتها. أو اضغط 🔍 وابحث عن أي أداة أو إعداد.
3. عدّل الإعدادات وشوف النتيجة مباشرة في المعاينة. الإعدادات الجاهزة فوق الإعدادات تطبّق شكل كامل بضغطة.
4. اضغط **«تطبيق»**. الحين الطبقة مربوطة (يظهر «ربط مباشر»): أي تعديل في اللوحة يتحدّث في الكومب فورًا.
5. زر **«مفعّل»** يوقف الأداة أو يشغلها، و**«إزالة»** يشيلها ويرجّع الطبقة مثل ما كانت.

للسرعة: زر ⚡ على بطاقة الأداة يطبّقها مباشرة بآخر إعدادات استخدمتها.

نصائح:

- النقاط (مثل مركز التكبير أو نقطة بداية المؤشر) تسحبها بالماوس داخل شاشة المعاينة.
- كل قيمة تقدر تعدّلها من Effect Controls مباشرة أو تحط لها كيفريمات أو تربطها بتعبير، واللوحة تقرأها وتتحدّث.
- للنص العربي: خلّ محرك النصوص في أفتر إفكتس على **South Asian and Middle Eastern** من Edit ‹ Preferences ‹ Type (على الماك: After Effects ‹ Settings أو Preferences ‹ Type)، ثم أعد التشغيل.
- الظلال في «المسرح ثلاثي الأبعاد» تظهر مع محرك Classic 3D أو Advanced 3D.

## الاستخدام مع بريمير برو (قوالب MOGRT)

اللوحة نفسها تشتغل داخل أفتر إفكتس. لبريمير برو، تصدّر شغلك كقالب موشن جرافيك (‎.mogrt) وتعدّله داخل بريمير بدون SaaSFlow:

1. في أفتر إفكتس، اشتغل على الكومب بأدوات SaaSFlow.
2. افتح **أدوات مساعدة ‹ التصدير ‹ تصدير إلى بريمير**. اختر هل تصدّر كل الكومب أو الطبقات المحددة، و«حماية البداية والنهاية» (عشان توقيت الدخول والخروج يبقى نفسه لما تطوّل الكليب أو تقصّره في بريمير)، ومكان الحفظ.
3. اضغط **«صدّر القالب»**.
4. في بريمير برو: إذا حفظته في مجلد قوالب بريمير، يطلع في لوحة القوالب (Window ‹ Essential Graphics، أو Graphics Templates في النسخ الأحدث). وإذا حفظته في مكان ثاني، استورده من نفس اللوحة.
5. اسحب القالب للتايملاين، وعدّل النصوص وعناصر تحكم SaaSFlow (الألوان، الأحجام، السرعات…) من لوحة الخصائص.

أداة **«التحكم الرئيسي»** تحوّل الطبقات المحددة إلى كومب قالب داخل أفتر إفكتس نفسه: كل نسخة منه لها نصها وألوانها (مثلًا عشرة أشرطة أسماء من كومب واحد).

استخدم بريمير برو من نفس سنة أفتر إفكتس أو أحدث.

## الأدوات

| المجموعة | القسم | الأدوات |
|---|---|---|
| **النصوص** | محرّكات النص | تحريك النص، محرّك النص الاحترافي، موجة النص، عنوان سينمائي |
|  | الكتابة والترميز | الكتابة الآلية، نص مشفّر، تبديل الكلمات |
|  | الأرقام والوقت | العدّاد، المؤقّت |
|  | إظهار النص | كشف بالانزلاق من خلف حافة، كشف بمسح ناعم |
|  | التمييز والإطارات | تظليل النص، خط تحت النص، إطار النص، إبراز الكلمات |
|  | الخط العربي | الكشيدة (التطويل)، الحركات (التشكيل)، الأرقام العربية |
|  | الحروف والمسارات | تفجير النص |
| **الحركة** | الدخول والخروج | تتابع الواجهة، الارتداد، دخول وخروج تلقائي |
|  | الحركات المتكررة | الطفو |
|  | المسارات والأثر | رسم المسار، التحرك على مسار |
|  | الفيزياء | الجاذبية، المدار، الريح، المغناطيس |
| **مؤثرات سريعة** | مؤثرات متكررة | النبض، التأرجح، الدوران، الوميض، الجيلي |
|  | لفت الانتباه | الاهتزاز |
|  | مؤثرات المظهر | الجلتش، النيون، اللمعة |
| **الكاميرا** | اهتزاز الكاميرا | اهتزاز الكاميرا، كاميرا محمولة، زلزال، اهتزاز الضربة، اهتزاز مع فلاش، اهتزاز مع تأثير العدسة، اهتزاز على الإيقاع |
|  | حركات الكاميرا | تكبير ذكي، رِق كاميرا ثلاثي الأبعاد، كاميرا مدارية، دولي زوم (فيرتيغو)، كين بيرنز |
|  | العدسة والإطار | التعتيم الجانبي (فينييت)، أشرطة سينمائية |
| **الانتقالات** | المسح | كشف بالمسح، كشف متدرج |
|  | البكسل والرقمي | مسح بكسلي، البكسلة |
|  | الأقنعة والأشكال | كشف بالأشكال |
|  | الضوء والبلور | تسرّب الضوء، انتقال الفلاش، ذوبان بالبلور |
|  | انتقالات ثلاثية الأبعاد | القلب ثلاثي الأبعاد، دوران المكعب، طي الصفحة |
| **المظهر** | التوهج والإضاءة | توهّج حقيقي، بلوم الإضاءة، أشعة الضوء، وهج العدسة |
|  | الظلال والعمق | الظل، ظل ساقط على الأرض، الظل الطويل، ظل التلامس |
|  | الانعكاس | الانعكاس، انعكاس على الماء |
|  | الزجاج والخامات | البطاقة الزجاجية، الزجاج السائل، الكروم والمعادن |
|  | الحدود | الحد الخارجي، إطار متقطع |
|  | التدرجات والألوان | تدرج سريع، التدرج الاحترافي، خريطة التدرج، تلوين سينمائي، دوران الألوان، إبراز لون واحد |
|  | الأنماط الفنية | حبيبات الفيلم، البوستر والتقطيع، شريط VHS، شاشة CRT قديمة |
|  | البلور والتركيز | تأثير المجسم المصغر، خطوط السرعة، انفجار الزووم، سحب التركيز |
|  | التشويه | تموجات الماء، الأمواج والراية، التضخيم والعدسة المكبرة، الدوامة، سراب الحرارة |
|  | المرايا والعدسات | المشكال (كاليدوسكوب)، المرآة، عدسة عين السمكة، اللف الدائري |
| **الشبكات** | الكاروسيل والسلايدر | الدوّار، مفاتيح الكاروسيل اليدوية |
|  | بناء الشبكات | بناء الشبكة، مفاتيح الشبكة اليدوية |
|  | التخطيطات | توزيع دائري، تبعثر وتجميع، رزمة ومروحة |
| **الواجهات** | المؤشر واللمس | مؤشر الفأرة، التمرير |
|  | التركيز | تسليط الضوء |
|  | عناصر التحكم | زر التبديل، شريط التقدم، شريط التمرير |
|  | التنبيهات والتفاعل | إشعار منبثق، مؤشر التحميل، أيقونة الحالة |
| **المولّدات** | الانفجارات | انفجار خطوط، قصاصات الاحتفال، لمعات |
|  | الخلفيات | خلفية متدرجة، خلفية شبكة، خلفية فقاعات ملونة |
|  | التعليقات التوضيحية | سهم، تحديد بالقلم، تعليق توضيحي |
|  | الأشكال | شكل متحرك، خطوط موجية، فقاعة سائلة |
| **البيانات** | المخططات | مخطط أعمدة، مخطط دائري، مخطط خطي |
|  | الإنفوجرافيك | عداد قياس، خطوات التقدم، مخطط أيقونات |
| **الكيفريمات** | المنحنيات | استوديو المنحنيات، منحنيات رياضية |
|  | مفاتيح فيزيائية | التجاوز المرن، ارتداد المفاتيح، الزنبرك، المط والانضغاط |
|  | التوقيت | تمديد الوقت، عكس المفاتيح، ذهاب وعودة، تتابع المفاتيح، محاذاة المفاتيح، عشوائية المفاتيح، ستوب موشن |
|  | أدوات المفاتيح | التكرار، تحويل لمفاتيح، تقليل المفاتيح، نوع المفاتيح |
| **التتبع** | أدوات التتبع | تتبع الكاميرا 3D، تتبع النقاط، تثبيت الفيديو، تنعيم التتبع |
|  | استخدام بيانات التتبع | الربط بالتتبع، Null للتتبع، استبدال الشاشة، القفل على نقطة، تمويه متتبَّع |
| **الصوت** | مكتبة الأصوات | مكتبة الأصوات، مصمم الأصوات، النغمة والصفارة |
|  | مؤثرات صوتية | الصدى (Reverb)، التكرار (Echo)، صوت الراديو والهاتف، الكتم (خلف الجدار)، المعادل الصوتي (EQ)، عكس الصوت، الكورس والفلانجر، الترعيد والاهتزاز، تلاشي الصوت، التلاشي المتداخل، توجيه الصوت (يمين/يسار)، سرعة الصوت |
|  | التفاعل مع الصوت | التفاعل مع الصوت، النبض مع الإيقاع، علامات الإيقاع، مُصوّر الصوت، خفض الموسيقى تلقائيًا |
| **ثلاثي الأبعاد** | مجسمات ثلاثية الأبعاد | مكعب ثلاثي الأبعاد، سحابة نقاط |
|  | المشهد ثلاثي الأبعاد | مسرح ثلاثي الأبعاد، شبكة منظور |
| **أدوات مساعدة** | التخطيط والمحاذاة | نقطة الارتكاز |
|  | الطبقات | نسخ التأثيرات، تنظيف الطبقة |
|  | ترتيب التأثيرات | ترتيب التأثيرات |
|  | التصدير | تصدير إلى بريمير، التحكم الرئيسي، رندر سريع، حفظ لقطة، مقاسات السوشال، ستايلاتي |

## حل المشاكل

- **ويندوز يعرض تحذير «Windows protected your PC» عند تشغيل ملف التثبيت:** اضغط More info ثم Run anyway (الملف غير موقّع لأنه مجاني ومفتوح المصدر).
- **الماك يرفض يفتح `Install-macOS.command`:** شوف الخطوة 3 في تثبيت الماك، أو استخدم طريقة Terminal.
- **اللوحة ما تظهر في Window ‹ Extensions:** شغّل ملف التثبيت (`Install-Windows.bat` أو `Install-macOS.command`) مرة ثانية وأعد تشغيل أفتر إفكتس.
- **رسالة «تعذّر تحميل سكربت SaaSFlow»:** أعد تشغيل أفتر إفكتس.
- **الأدوات الجديدة تعطي خطأ بعد التحديث:** اقفل أفتر إفكتس وافتحه من جديد (اللوحة تحاول تعيد تحميل السكربت الجديد تلقائيًا).
- **الإزالة:** `Uninstall-Windows.bat` أو `Uninstall-macOS.command`. الطبقات اللي حرّكتها تبقى شغالة لأن تعابيرها ما تحتاج اللوحة.

## كيف انختبرت

كل أداة تنطبق وتتحدّث وتنشال داخل نسخة محاكاة لأفتر إفكتس، وكل تعبير تكتبه الأداة يتنفّذ ويتفحّص (على الطبقات العادية و3D تحت كاميرا والمربوطة والمقصوصة)، واللوحة نفسها مجرّبة في متصفح مع كل أداة وكل إعداد جاهز. إذا لقيت أداة تتصرف غير المتوقع في أفتر إفكتس الحقيقي، بلّغنا عنها بإصدار أفتر إفكتس ونظامك.

## عن مستقبل CEP

اللوحة مبنية على CEP، وهو نظام الإضافات الحالي في أفتر إفكتس. أعلنت أدوبي أن إضافات UXP بتوصل لأفتر إفكتس رسميًا في الربع الثاني 2027، وأن لوحات CEP بتتعطل افتراضيًا في ديسمبر 2028 (يقدر المستخدم يشغلها يدويًا)، وبتنشال من البرنامج ابتداءً من ديسمبر 2029. يعني SaaSFlow يشتغل على الإصدارات الحالية، وقبل ديسمبر 2028 يحتاج نسخة UXP. المصادر: [Adobe UXP Migration Center](https://developer.adobe.com/uxp/migration-center/) و[إعلان أدوبي في المنتدى](https://community.adobe.com/announcements-532/after-effects-is-adding-uxp-plugin-support-public-beta-now-open-1656525).

</div>

---

## English

**Free motion toolkit for After Effects: for SaaS, UI and Arabic text, and now for motion graphics work of every kind.**

SaaSFlow is an After Effects panel with **195 tools in 60 sections** under 15 groups. Every tool has a **live preview** inside the panel that animates continuously, and a **live link** with your composition: once a tool is applied, every change in the panel updates the layer straight away.

- Free for everyone: no license, activation or account.
- One file for Windows and macOS.
- Arabic and English interface (the «ع / EN» button), dark and light themes.
- Built for Arabic text: letters stay joined in the preview, and motion follows the text direction (right to left) automatically.
- Every tool builds expressions and Effect Controls, so your project renders anywhere, even without SaaSFlow installed.

### What's new in 2.1.1

From the first full check report: 196 cases, with a picture of each tool from your machine.

- **Bloom:** it showed nothing at all; After Effects' measurements matched the scene without it. Its glow was On Top, where the layer stays over its own glow, so the glow hides under any opaque picture. The glow now shows over the picture while it glows, and adds nothing at 0. The same fix is in CRT Screen, Flash Transition and Shake + Flash. In 2.0.9 we wrote that On Top shows the glow of adjustment layers; the check showed the opposite.
- **Pixel sizes follow the comp:** the tools' pixel values are set for a comp 1080 pixels on its short side, so on your 2160x3840 comp they came out half size. Examples: progress bars and loaders, confetti and sparkles, shake strength, Magnet, the tracked blur's region. The panel now multiplies them by (short side ÷ 1080) and shows the real pixels, slider ranges included. It saves them for 1080, so they follow a comp of another size. The Cursor's 100% is now right for any comp.
- **The check itself (self check 10):**
  - **Sounds:** 19 sound cases failed. When After Effects loads the host script from the panel, the script does not know where the extension is, so it did not find the built-in sounds. The panel now tells it, and the report's first lines say whether the sounds were found. The check uses longer sounds (typing, a riser) that cover the moments it measures.
  - **Stagger Keys and Randomize Keys:** they found selected keys on one layer of three, because making a new layer deselects the keys of the others. The check now makes the layers first, then keys and selects them, and selects them again just before the tool runs.
  - **Export to Premiere and Master Controls:** the check stopped on them with Object is invalid, because the tool replaces the comp or moves the text into a precomp. The check now finds them again and goes on. Any error while measuring is written in the tool's line and no longer stops the check.
  - **Picture moments:** keyframe tools are pictured just after the first, the middle and the last key (0.8, 2.15 and 4.6 s), so overshoot, bounce, loops and go-and-back show. Page Curl is pictured at the end of the layer, where it happens.
  - **Clearer scenes:** Harakat on a text with diacritics, Arabic Digits on a text with digits, Shine on a coloured text, glass over a backdrop. Shadows on light cells, 3D cameras in front of a far backdrop, Motion Streak on a fast move, Glitch with close bursts.
  - **Tone, Sound Library and Sound Designer:** checked without a picture, since they make sound only; the report names the sound each one added.
  - **"Nothing shows"** no longer flags small things in a big frame (Loader, Confetti, Sparkles, Arrow, Callout).
  - **A new measurement:** Glow's composite modes on an opaque square, all three values, so we can confirm the Bloom fix on your machine.
- **New tests:** the mock now behaves like After Effects when layers and keys are selected, and makes objects that a command replaces invalid. With it, the previous version fails Stagger Keys as it did for you, and this one passes. Another test checks that adjustment-layer glows show over the picture while they glow.

### What's new in 2.1.0

- **A check of every tool:** Self Check (Utilities › Diagnostics) now tries all 195 tools of the panel, one group, or the quick set of 11. Each tool runs in a test comp the size and frame rate of yours, holding what it needs: an Arabic and English text, cards, selected keys, a sound, test footage with tracking data, or nothing at all.
- **A line and a picture per tool:** the report has a line for each tool (ok, warning or failed; the layers, effects and keys it added; any expression errors; pixel measurements taken by After Effects itself), and each tool gets a picture at three moments. The pictures of a group go on contact sheets, twelve tools to a sheet.
- **Where it all goes:** Documents/SaaSFlow/Check/‹date and time›: report.txt, a sheets folder and a tools folder with one picture per tool. The test comps stay in a 'SaaSFlow Check' bin in the project; Remove test comps takes them away.
- **Your comps are left alone:** tools that run an After Effects command (tracking, Convert Audio to Keyframes) run only once their test comp is the one in the viewer; exports open no windows and start no renders, and the files they write are deleted once checked. The report ends with a line confirming your comp is as it was.
- **Fixed: 35 tools were missing from the home screen.** Since 2.0 the Animate, Camera and Transitions groups showed empty, so their tools could only be found by searching. Every tool shows now.
- **New tests:** the full check runs every tool in the mock, and a test makes sure every tool has its place on the home screen.

### What's new in 2.0.9

From the seventh self check report. All eleven cases now work in a real After Effects: Cast Shadow lies on the floor and leans left, and Outline glows.

- **Pro Gradient:** a faint black halo showed round the text even with Radiance at 0. After Effects' Glow on Behind, its default, keeps the glow's spread round the layer whatever its intensity, so a glow at 0 became a black halo. Radiance is now On Top: at 0 it adds nothing, and turned up it adds light over and round the text. The preview shows it the same way.
- **The same pattern elsewhere:** CRT Screen, Flash Transition, Focus Pull, Blur Dissolve, Sparkles, Liquid Blob and Perspective Grid now glow On Top. On CRT and Flash, which are adjustment layers, the glow lay hidden under the picture. It shows now.
- **Glow:** passes not in use now draw nothing, and neither does any pass when the tool is switched off.
- **A new test:** goes through every tool and checks that no glow is left on Behind at intensity 0.
- **Self Check (self check 8):** measures Pro Gradient again with Radiance at 60, to check that light shows round the text with no dark ring.

### What's new in 2.0.8

From the fifth self check report (Reflection, Water Reflection and Liquid Glass now work in a real After Effects, and the units line confirmed the Fill cause):

- **Cast Shadow:** it showed as a diagonal band rising above the text instead of lying on the floor. After Effects' Transform effect moves points up and down, not sideways, when Skew Axis is 0. A copy flipped up or down now leans about axis 90, so the shadow stays on the floor. A positive angle leans it to the left, as in the preview. On footage the lean is worked out before the layer is flipped, so it leans by the same amount.
- **Shadow, Neon, Glow:** the units line showed that Drop Shadow's Opacity and Glow's Threshold are 0-255 to scripts and 0-100 to expressions. The unit check added in 2.0.7 corrects this, so the value you set comes through instead of saturating at 100%.
- **Preview:** the light in the Cast Shadow preview now sits on the side opposite the lean.
- **Liquid Glass:** the opacity of the text seen through the glass goes through the unit check too.
- **Self Check (self check 7):** reports the shadow's skew and axis and how much shadow lies past each end of the text. It runs Outline with its glow on, and adds the Transform effect's Opacity to the units line.

### What's new in 2.0.7

From the fourth self check report (switching each effect off on its own found the cause):

- **Reflection, Water Reflection, Cast Shadow:** the cause was the Fill effect. Its Opacity sets the opacity of the whole layer, not how much colour is laid on. The report's numbers also show our value reaching After Effects a hundred times too small, because scripts read it as 0-1 and expressions as 0-100. So the whole copy vanished, even a plain reflection with no colour. A Tint effect with the same colour at both ends now colours the copy, and its amount is a share of its own 100% default.
- **Liquid Glass:** the same cause. The Fill on the glass body, an adjustment layer, cut the letters out of the comp, so they showed black. A Tint now colours the glass.
- **Shake + Flash, Flash Transition, Tracked Blur (bar):** they used Fill the same way on an adjustment layer, which blanked the frame between flashes, or where the bar was. They use Tint too.
- **Percentages in every tool:** before a tool writes a percentage into an effect, it checks the unit expressions read it in, so the value comes out right whatever that unit is.
- **Self Check (self check 6):** a new report line shows the units your After Effects uses for four percentage settings, to confirm the diagnosis.

### What's new in 2.0.6

From the third self check report (Pro Gradient, Light Rays and the grid now work in a real After Effects):

- **Reflection, Water Reflection, Cast Shadow:** the copy showed with only its flip on and vanished with Fill and Blur after it: After Effects ran those effects only inside the text's own box. The flip is now the copy's last effect: the other effects work where the text is, then their result is flipped.
- **Liquid Glass:** the glass body erased what was under the letters, so the black surface showed. The gloss (CC Light Sweep) moved from the body to the surface, and its Light Reception stays at After Effects' default (Chrome too). The self check switches the body's effects off one at a time, to find the cause if it stays.
- **Menus:** in After Effects 2027 a Dropdown Menu Control becomes a pseudo effect. It now counts as a control, so reflection and glass copies follow the layer's menus.
- **Light Rays:** Grow Bounds is added by its 2027 name (Red Giant GrowBounds) first.
- **Self Check:** an opaque base under the glass backdrop; each effect of a flipped copy is switched off on its own.

### What's new in 2.0.5

From the second self check report (its diagnosis found the causes):

- **Reflection, Water Reflection, Cast Shadow:** the copy showed with its effects off and vanished with them on: After Effects drew nothing of a text copy with a negative scale and effects. The copy now keeps its plain scale and a Transform effect flips it, turned with the layer when it is rotated.
- **Pro Gradient:** 4-Color Gradient at Opacity 0 emptied the layer. It is only added for Four Corners; changing the shape rebuilds the rig.
- **Liquid Glass:** the layer used as the glass's matte lost its Screen mode, so the letters showed black. The matte is now a separate hidden copy and the surface stays in Screen.
- **Self Check:** a per-effect diagnosis for the gradient and rays, per-layer for the glass; the grid row is measured where the grid is (the grid works).

### What's new in 2.0.4

From the self check report of a real After Effects 2027:

- **Pro Gradient, Gradient, Gradient Map and Chrome:** the text vanished. Set Matte took its matte from the text itself, but After Effects runs text and shape effects after placing the layer in the comp, so the matte landed elsewhere. It is no longer used on text and shapes; the gradient stays inside the letters.
- **Light Rays:** were cut at the text's box. Grow Bounds before them lets them spread over the comp.
- **Reflection, Water Reflection, Cast Shadow:** the fade mask is in Add mode instead of Intersect when it is the copy's only mask. The check now also measures the copy with each part switched off in turn, to show what hides it if it is still hidden.
- **Self Check:** a striped backdrop behind Liquid Glass so the refraction shows; the grid is measured at 4.5 s, once it has built.

### What's new in 2.0.3

- **Self Check, sharper:** each tool in its own comp, measured from the pixels actually drawn (the box, below, a ring round it, far away); every expression checked at several times; a PNG of each case in Documents/SaaSFlow/Check; the comps stay in a 'SaaSFlow Check' bin to look at.

### What's new in 2.0.2

- **A keyframe button beside every setting:** a diamond next to every slider, angle, colour and switch in every tool. Click it for a key at the playhead, again to remove it; the arrows step to the previous and next key, and right-click clears the setting's keys. Once a setting has a key, every change from the panel keys the playhead (as After Effects does). Keys stay when you apply the tool again.
- **Self Check (Utilities › Diagnostics):** tries reflections, shadows, outline, glass, rays, gradient, glow and the grid on a test comp the size of yours, lets After Effects measure where each part lands and how much shows, and gives you a report to copy and send.
- **Grid Builder:** the build-order code that raised "Internal error" at line 59 is rewritten. Grid Focus Keys now zoom in by themselves (with Zoom at 0 a key showed no move). Moving the null moves the whole grid, by design.
- **Outline:** glow twice as strong, up to 500%, with Glow Size.
- **Liquid Glass:** Layer Through Glass (30%) so the glass shows over flat backgrounds and thin text, with stronger edges and tint.
- **Pro Gradient:** text no longer disappears.

### What's new in 2.0.1

Fixes from real use on text layers:

- **Effects on text and shape layers:** Light Rays, Shine, Bulge, Twirl, Mirror, Fisheye, Polar Warp and Ripple now sit on the text instead of being measured from the comp's corner.
- **Reflection, Water Reflection, Cast Shadow, Long Shadow, Outline and Liquid Glass:** the copy now sits exactly over the layer (it showed up at the comp's corner), and Outline shows.
- **"dimension" errors** are gone from Pro Gradient, Chrome, Gradient Map, Color Grade and Light Rays, and gradients stay inside the layer's shape instead of filling the comp.
- **Gradient Map:** on one-colour text the colours run across it (Map By and Angle).
- **Hue Cycle:** white or grey text is first tinted with a base colour, so there is a hue to turn.
- **Color Pop and Posterize:** a warning on one-colour layers, and a preview on a picture.
- **Film Grain, VHS and CRT:** with a layer selected, the look stays on that layer.
- **Grid Builder:** the expression error is fixed; manual grid and carousel keys find the rig even when the Null is not selected.
- **Hover:** a new Timed mode moves in, holds and moves out by itself, with no cursor.
- **Typing:** the panel stays quiet while you type in the comp and never writes over what you type in its fields.
- **Curve Studio:** a smaller graph that fits the panel.
- **Quick Render:** opens the Render Queue, where Stop and Pause work.
- **Playhead and trimmed layers:** every tool is tested on layers that start mid-timeline, slid or trimmed, with the playhead in different places. Scatter now gives the same layout for the same seed.

### What's new in 2.0

From 35 tools to **195**. The categories are now groups with sections (60 of them), plus search across everything.

- **A real glow** (Looks › Glow & Light): a multi-pass glow with full control over every pass, plus Bloom, Light Rays and Lens Flare.
- **A whole Tracking group:** 3D Camera Tracker, Point Tracker and Stabilizer, all After Effects' own trackers set up from the panel; then tools that use the track: Attach to Track, Track Null, Screen Replace, Lock On and Tracked Blur.
- **A Keyframes group:** Curve Studio reshapes the curve of the keyframes selected in the timeline with a Bézier you drag, with ready curves and your own saved ones. Also Math Curves, physics keys (Overshoot, Key Bounce, Spring, Squash & Stretch), timing (Time Stretch, Reverse, Go And Back, Stagger, Align, Randomize, Stop Motion) and utilities (Loop, Bake, Simplify, Key Type).
- **An Audio group:** an original sound library that ships with SaaSFlow, or link your own folder; search, listen with real waveforms, and add a sound at the playhead, at the start of the selected layers or on their markers. A Sound Designer makes new sounds, 12 audio effects come with presets (Reverb, Echo, Radio Voice, Muffle, EQ, Reverse, Chorus, Tremolo, Fade, Crossfade, Pan, Speed), and audio-reactive tools drive your layers.
- **A Camera Shake section:** shake that builds to a peak in the middle and calms down, or holds steady for the whole span, with real randomness; plus Handheld, Earthquake, Impact, Shake + Flash, Lens Shake and Beat Shake.
- **Liquid Glass:** the layer becomes real glass that bends what is behind it, with frost, dispersion, tint, lit edges, gloss and liquid motion. Works on 3D layers through a camera.
- **3D layers:** every motion, look, text and grid tool that works on a layer is tested on 3D layers under a camera, on parented layers and on separated position.
- **Effect Order:** reorder the effects on a layer, e.g. put Glow above Shadow so only the text glows, not its shadow.
- **Reflection:** a full mirrored copy, a black shadow only, or tinted; set its side, fade, gap, stretch, skew and blur. Plus Water Reflection.
- **Grid Builder in the Carousel group:** lay layers out in a grid and fly a virtual camera between its cells, with focus scale, dim and blur, 3D tilt and a curved wall; **manual keyframes** for the carousel and the grid; radial, scatter and deck layouts.
- **Premiere Pro through MOGRT templates:** Export to Premiere saves the comp as a .mogrt whose texts and SaaSFlow controls are editable in Premiere (see below).
- **Pro Gradient:** up to five stops in four shapes (linear, radial, reflected, four corners), with motion, hue cycling, grain and a soft radiance; works in 3D.
- **Text animation:** Text Animator Pro (build your own per-unit move: X/Y/Z offset, scale, rotation, real 3D letter flips, opacity, blur, tracking, skew, color), Text Wave, Cinematic Title, Scramble, Word Rotator, Timer, text reveals, highlight, underline and box, and Arabic type tools: Kashida, Harakat and Arabic digits.
- **Whole new groups:** Physics, Light/Blur and 3D transitions, more Looks (shadows, materials, stylize, blur, warp, optics), UI controls and feedback, generators (bursts, backgrounds, annotations, shapes), Data (charts and infographics), 3D objects and scenes, and Export (Quick Render, Save Frame, Social Versions, My Looks).

### Install

**One file for Windows and macOS:** [`dist/SaaSFlow-2.1.1.zip`](dist/SaaSFlow-2.1.1.zip) holds the same panel and an installer for each system.

**Windows:** extract the ZIP, close After Effects and run `Install-Windows.bat`. Then open **Window › Extensions › SaaSFlow**.

**macOS (Intel and Apple Silicon):** double-click the ZIP to extract it, close After Effects and double-click `Install-macOS.command`. Then open **Window › Extensions › SaaSFlow**.

- If macOS says it could not verify the file (macOS 15 and later): click **Done**, open **System Settings › Privacy & Security**, scroll down and click **Open Anyway**, then **Open**. On macOS 14 and earlier: right-click the file › **Open**.
- If macOS asks to let Terminal open your Downloads folder, click **Allow**.
- Without any warning: open **Terminal**, type `bash` and a space, drag `Install-macOS.command` into the window and press Return.

**Updating from an earlier version:** the same steps. The installer replaces the old version, and layers you animated with it keep working.

**Manually:** copy the `com.saasflow.ae` folder to `%APPDATA%\Adobe\CEP\extensions\` (macOS: `~/Library/Application Support/Adobe/CEP/extensions/`) and set `PlayerDebugMode` = `1` (a string value) under `HKEY_CURRENT_USER\Software\Adobe\CSXS.12` (macOS: `defaults write com.adobe.CSXS.12 PlayerDebugMode 1`), and the same for the neighbouring CSXS numbers.

Requires After Effects 2022 or later, on Windows or macOS (Intel or Apple Silicon).

### Use

1. Select one or more layers (generators, data and 3D tools need no selection).
2. Pick a group in the row at the top to see its sections and tools, or press 🔍 and search for any tool or setting.
3. Adjust the settings and watch the preview. The presets above the settings apply a whole look in one click.
4. Click **Apply**. The layer is now linked ("Live link"): every change in the panel updates it immediately.
5. **On** switches the rig off and on; **Remove** takes it away and restores the layer.

In a hurry? The ⚡ button on a tool card applies it straight away with your last settings.

Drag the points (zoom focus, cursor start point, carousel pins) directly on the preview. Every value can also be changed in Effect Controls, keyframed or linked with an expression; the panel reads it back. For Arabic text, set After Effects' text engine to *South Asian and Middle Eastern* (Edit › Preferences › Type; on macOS: After Effects › Settings or Preferences › Type). The 3D Stage's shadows show with the Classic 3D or Advanced 3D renderer.

### Premiere Pro (MOGRT templates)

The panel runs in After Effects. For Premiere Pro, export your work as a Motion Graphics template (.mogrt) and edit it in Premiere without SaaSFlow:

1. Build the comp in After Effects with SaaSFlow.
2. Open **Utilities › Export › Export to Premiere**. Choose the whole comp or the selected layers, Protect Intro/Outro (the in and out keep their timing when the clip is stretched in Premiere) and where to save.
3. Click **Export .mogrt**.
4. In Premiere Pro: saved to Premiere's templates folder, it shows in the templates panel (Window › Essential Graphics, or Graphics Templates in newer versions); saved elsewhere, import it from that panel.
5. Drag it to the timeline and edit its texts and SaaSFlow controls (colours, sizes, speeds…) in the properties panel.

**Master Controls** turns the selected layers into a template comp inside After Effects itself: each copy has its own text and colours (ten lower thirds from one comp).

Use a Premiere Pro version from the same year as your After Effects, or newer.

### Tools

| Group | Section | Tools |
|---|---|---|
| **Text** | Text Animators | Text Animation, Text Animator Pro, Text Wave, Cinematic Title |
|  | Typing & Code | Typing, Scramble Text, Word Rotator |
|  | Numbers & Time | Counter, Timer |
|  | Text Reveals | Mask Slide Reveal, Soft Wipe Reveal |
|  | Highlights & Boxes | Text Highlight, Text Underline, Text Box, Word Emphasis |
|  | Arabic Type | Kashida, Harakat, Arabic Digits |
|  | Letters & Paths | Exploder |
| **Animate** | Entrances | UI Sequence, Bounce, Auto In-Out |
|  | Loops | Float |
|  | Paths & Trails | Path Draw, Follow Path |
|  | Physics | Gravity, Orbit, Wind, Magnet |
| **Quick FX** | Loop FX | Pulse, Swing, Spin, Blink, Jelly |
|  | Attention | Shake |
|  | Look FX | Glitch, Neon, Shine |
| **Camera** | Camera Shake | Camera Shake, Handheld, Earthquake, Impact Shake, Shake + Flash, Lens Shake, Beat Shake |
|  | Camera Moves | Smart Zoom, 3D Camera Rig, Orbit Camera, Dolly Zoom, Ken Burns |
|  | Lens & Frame | Vignette, Letterbox |
| **Transitions** | Wipes | Wipe Reveal, Gradient Reveal |
|  | Pixel & Digital | Pixel Wipe, Pixelate |
|  | Mask & Shape | Shape Reveal |
|  | Light & Blur | Light Leak, Flash Transition, Blur Dissolve |
|  | 3D Transitions | Flip 3D, Cube Turn, Page Curl |
| **Looks** | Glow & Light | Glow, Bloom, Light Rays, Lens Flare |
|  | Shadows & Depth | Shadow, Cast Shadow, Long Shadow, Contact Shadow |
|  | Reflections | Reflection, Water Reflection |
|  | Glass & Materials | Frosted Card, Liquid Glass, Chrome & Metals |
|  | Outlines | Outline, Dashed Border |
|  | Gradients & Color | Quick Gradient, Pro Gradient, Gradient Map, Color Grade, Hue Cycle, Color Pop |
|  | Stylize | Film Grain, Posterize, VHS, CRT Screen |
|  | Blur & Focus | Tilt-Shift, Motion Streak, Zoom Burst, Focus Pull |
|  | Warp | Ripple, Waves & Flag, Bulge & Magnify, Twirl, Heat Haze |
|  | Mirrors & Optics | Kaleidoscope, Mirror, Fisheye, Polar Warp |
| **Grids** | Carousels & Sliders | Carousel, Carousel Keys |
|  | Grid Builder | Grid Builder, Grid Focus Keys |
|  | Layouts | Radial Layout, Scatter & Assemble, Deck & Fan |
| **UI** | Cursor & Touch | Cursor, Hover |
|  | Focus | Spotlight |
|  | UI Controls | Toggle Switch, Progress Bar, Slider |
|  | Feedback | Toast Notification, Loader, Status Icon |
| **Generate** | Bursts | Line Burst, Confetti, Sparkles |
|  | Backgrounds | Gradient Background, Grid Background, Blob Background |
|  | Annotations | Arrow, Mark Around, Callout |
|  | Shapes | Animated Shape, Wave Lines, Liquid Blob |
| **Data** | Charts | Bar Chart, Donut / Pie Chart, Line Chart |
|  | Infographics | Gauge, Steps / Progress, Pictogram |
| **Keyframes** | Curves | Curve Studio, Math Curves |
|  | Physics Keys | Overshoot, Key Bounce, Spring, Squash & Stretch |
|  | Timing | Time Stretch, Reverse Keys, Go And Back, Stagger Keys, Align Keys, Randomize Keys, Stop Motion |
|  | Keyframe Utilities | Loop, Bake Keys, Simplify Keys, Key Type |
| **Tracking** | Trackers | Camera Tracker, Point Tracker, Stabilizer, Smooth Track |
|  | Track Data | Attach to Track, Track Null, Screen Replace, Lock On, Tracked Blur |
| **Audio** | Sound Library | Sound Library, Sound Designer, Tone & Beep |
|  | Audio Effects | Reverb, Echo, Radio Voice, Muffle, EQ, Reverse Audio, Chorus & Flanger, Tremolo & Vibrato, Audio Fade, Crossfade, Audio Pan, Audio Speed |
|  | Audio Reactive | Audio React, Beat Pulse, Beat Markers, Audio Visualizer, Auto Duck |
| **3D** | 3D Objects | 3D Cube, Point Cloud |
|  | 3D Scene | 3D Stage, Perspective Grid |
| **Utilities** | Layout | Anchor Point |
|  | Layers | Copy Rigs, Clean Up |
|  | Effect Stack | Effect Order |
|  | Export | Export to Premiere, Master Controls, Quick Render, Save Frame, Social Versions, My Looks |

### How it is tested

Every tool is applied, updated and removed in a mock of After Effects, and every expression it writes is run and checked (on plain layers, 3D layers under a camera, parented and trimmed layers); the panel itself is exercised in a browser with every tool and every preset. If a tool misbehaves in the real After Effects, please report it with your After Effects version and system.

### About CEP

SaaSFlow is a CEP panel. Adobe plans UXP plugins for After Effects to reach general availability in Q2 2027, to disable CEP panels by default in December 2028 (users can turn them back on), and to remove CEP starting December 2029. Sources: [Adobe UXP Migration Center](https://developer.adobe.com/uxp/migration-center/), [Adobe announcement](https://community.adobe.com/announcements-532/after-effects-is-adding-uxp-plugin-support-public-beta-now-open-1656525).

### Develop

```
npm install
npm test           # builds extension/jsx/host.jsx from src/host and runs every tool in a mock After Effects
npm run package    # writes dist/SaaSFlow-<version>.zip
```

- `src/host/` — the ExtendScript host (ES3, ASCII only), one file per tool family; `build/build.mjs` joins them into `extension/jsx/host.jsx` and writes the tool definitions to `extension/js/defs.js`.
- `extension/` — the CEP panel: `index.html`, `css/app.css`, `js/app.js` (UI and live link), `js/tools.js` (groups and sections), `js/tools/` (each family's labels, Arabic text and presets), `js/preview/` (the live preview engine and one preview per tool), `js/cep.js` (bridge to After Effects, plus a demo host so the panel also runs in a normal browser), `sounds/` (the built-in sound library, made by `build/sounds.mjs`).
- `test/` — a mock of the After Effects object model and expression engine that applies, updates, reads and removes every tool and evaluates every expression it writes.

To try the panel outside After Effects, serve the `extension` folder (for example `npx http-server extension`) and open `index.html`: it runs against a built-in demo host.

### License

MIT (see `LICENSE`). Fonts: Inter and IBM Plex Sans Arabic, SIL Open Font License 1.1 (see `extension/fonts`). The sounds in `extension/sounds` are original, generated by SaaSFlow's own synthesizer.
