# SaaSFlow

<div dir="rtl">

**أدوات موشن مجانية لأفتر إفكتس — للتطبيقات والواجهات والنصوص العربية.**

لوحة (Panel) لأفتر إفكتس فيها **35 أداة** لتحريك واجهات التطبيقات والنصوص، مع **معاينة حية** داخل اللوحة تتحرك على طول، و**ربط مباشر** مع الكومب: بعد ما تطبّق الأداة، أي تعديل في اللوحة يتحدّث على الطبقة فورًا.

- مجانية بالكامل للجميع: بدون ترخيص ولا تفعيل ولا حساب.
- الواجهة بالعربي والإنجليزي (زر «ع / EN»)، ووضع داكن وفاتح.
- مصممة للنص العربي: الحروف تبقى متصلة في المعاينة، واتجاه الحركة يتبع اتجاه النص تلقائيًا (من اليمين لليسار).
- كل أداة تبني تعابير (Expressions) يتحكم بها Effect Controls. يعني ملف المشروع يشتغل عند أي شخص حتى لو ما عنده الإضافة.

</div>

![SaaSFlow panel](docs/panel.png)

<div dir="rtl">

## الجديد في 1.1

**1.1.1:** إصلاح: كل الأدوات خارج قسم النصوص كانت ترفض طبقات النص والأشكال في أفتر إفكتس وتقول «حدّد طبقة واحدة أو أكثر أولاً». الحين تشتغل عليها.

- **12 أداة جديدة:** رسم المسار، التحرك على مسار، كشف بالأشكال (ترانزشن بالماسكات)، البكسلة، و**8 مؤثرات سريعة**: النبض، التأرجح، الدوران، الوميض، الجيلي، الجلتش، النيون، اللمعة.
- **تطبيق بضغطة زر:** زر ⚡ على كل بطاقة أداة يطبّقها على الطبقات المحددة بآخر إعدادات استخدمتها (أو الافتراضية) بدون ما تفتح الأداة.
- **بحث شامل:** زر البحث 🔍 أعلى اللوحة يلقى أي أداة أو أي إعداد داخل الأدوات.
- **موشن بلور** لكل أداة حركية، مع شريط لقوة البلور.
- **الدوّار:** أنماط جديدة (كوفر فلو، رزمة، عجلة)، وعنصر نشط وخطوات واتجاه وتكبير وتمويه للعمق.
- كل الأدوات تشتغل على الطبقات اللي تبدأ من نص التايملاين أو المقصوصة من بدايتها.
- المعاينة ثابتة فوق، والإعدادات بس هي اللي تتمرر.

</div>

<div dir="rtl">

## التثبيت

**ملف واحد للويندوز والماك:** [`dist/SaaSFlow-1.1.1.zip`](dist/SaaSFlow-1.1.1.zip). فيه نفس اللوحة، ومعها ملف تثبيت لكل نظام.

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

**التحديث من نسخة سابقة:** نفس الخطوات. ملف التثبيت يستبدل النسخة القديمة، والطبقات اللي حرّكتها بالنسخة القديمة تبقى شغالة.

**يدويًا:**

- ويندوز: انسخ مجلد `com.saasflow.ae` إلى `%APPDATA%\Adobe\CEP\extensions\`، وأضف القيمة `PlayerDebugMode` = `1` (نوع String) في `HKEY_CURRENT_USER\Software\Adobe\CSXS.12` (وكرّرها لأرقام CSXS القريبة مثل 11 و13).
- ماك: انسخ مجلد `com.saasflow.ae` إلى `~/Library/Application Support/Adobe/CEP/extensions/` (في Finder: Go ‹ Go to Folder)، وشغّل في Terminal الأمر `defaults write com.adobe.CSXS.12 PlayerDebugMode 1` (وكرّره لـ 11 و13).

المتطلبات: أفتر إفكتس 2022 أو أحدث، على ويندوز أو ماك (Intel أو Apple Silicon).

## طريقة الاستخدام

1. حدّد طبقة أو أكثر في التايملاين.
2. اختر أداة من اللوحة. المعاينة تشتغل على طول، وإذا كانت الطبقة المحددة نصًا تعرض نصّك نفسه.
3. عدّل الإعدادات وشوف النتيجة مباشرة في المعاينة.
4. اضغط **«تطبيق»**. الحين الطبقة مربوطة (يظهر «ربط مباشر»): أي تعديل في اللوحة يتحدّث في الكومب فورًا.
5. زر **«مفعّل»** يوقف الأداة أو يشغلها، و**«إزالة»** يشيلها ويرجّع الطبقة مثل ما كانت.

للسرعة: زر ⚡ على بطاقة الأداة يطبّقها مباشرة بدون ما تفتحها.

نصائح:

- النقاط (مثل مركز التكبير أو نقطة بداية المؤشر) تسحبها بالماوس داخل شاشة المعاينة.
- «البدء من مؤشر الوقت»: الحركة تبدأ من مكان مؤشر الوقت الحالي في التايملاين.
- «موشن بلور» في الأدوات الحركية يشغّل البلور للطبقة والكومب، و«قوة البلور» تغيّر زاوية الغالق للكومب كله.
- رسم المسار يحتاج طبقة أشكال (Shape Layer). للنصوص: Layer ‹ Create ‹ Create Shapes from Text أولًا.
- التحرك على مسار: حدّد الطبقات، ثم حدّد أخيرًا طبقة أشكال فيها مسار مرسوم بالقلم (أو طبقة فيها ماسك) والحركة تمشي عليه. إذا ما فيه مسار في التحديد، تنضاف طبقة «SaaSFlow Path» بمنحنى جاهز تقدر تعدّله بأداة القلم.
- تقدر تعدّل القيم من Effect Controls مباشرة، واللوحة تقرأها وتتحدّث.
- للنص العربي: خلّ محرك النصوص في أفتر إفكتس على **South Asian and Middle Eastern** من Edit ‹ Preferences ‹ Type (على الماك: After Effects ‹ Settings أو Preferences ‹ Type)، ثم أعد التشغيل.

## الأدوات

| | الأداة | وش تسوي |
|---|---|---|
| **النصوص** | تحريك النص | حرّك الحروف أو الكلمات أو الأسطر بأنماط جاهزة (12 نمط). |
| | الكتابة الآلية | كتابة آلية بمؤشر وامض وإيقاع بشري طبيعي. |
| | تفجير النص | بعثرة الحروف في كل اتجاه أو تجميعها من القطع. |
| | العدّاد | عدّاد أرقام بفواصل وبادئة ولاحقة وأرقام عربية (٠١٢٣). |
| **الحركة** | تتابع الواجهة | إظهار عناصر الواجهة واحدًا تلو الآخر (بالترتيب، عكسي، من اليمين، عشوائي…). |
| | الارتداد | ظهور نابض أو سقوط أو انزلاق، أو ارتداد بعد مفاتيحك. |
| | الدوّار | بطاقات في حلقة ثلاثية الأبعاد أو على منحنى أو كوفر فلو أو رزمة أو عجلة. |
| | دخول وخروج تلقائي | دخول وخروج يتبعان بداية الطبقة ونهايتها تلقائيًا. |
| | الطفو | حركة طفو هادئة ومتكررة تمنح العناصر حيوية. |
| | الاهتزاز | اهتزاز رسالة خطأ أو صدمة أو اهتزاز مستمر. |
| | رسم المسار | ارسم الخطوط تدريجيًا أو امسحها أو حرّك جزءًا منها على المسار (طبقات الأشكال). |
| | التحرك على مسار | حرّك الطبقات على مسار مرسوم بالقلم أو ماسك أو منحنى جاهز، وتتوجّه مع المسار. |
| **مؤثرات سريعة** | النبض | نبضة متكررة: ناعمة أو كنبض القلب أو قفزة. |
| | التأرجح | تمايل مثل لافتة معلقة، حول أي طرف. |
| | الدوران | دوران مستمر أو لفة واحدة أو قلب مثل البطاقة. |
| | الوميض | وميض أو ستروب أو ارتعاش مثل ضوء متقطع. |
| | الجيلي | اهتزاز مطاطي بالضغط والمط. |
| | الجلتش | قفزات رقمية ووميض وتقطيع إلى شرائح. |
| | النيون | توهج مثل أنبوب النيون، مع نبض وارتعاش اختياريين. |
| | اللمعة | لمعة ضوء تعبر الطبقة كل بضع ثوانٍ. |
| **الانتقالات** | كشف بالمسح | اكشف أي طبقة بمسح ناعم أو بكتلة لونية. |
| | كشف متدرج | كشف ناعم بحافة متوهجة بلونين. |
| | مسح بكسلي | مسح بكسلي بحافة متعرجة ومضيئة. |
| | كشف بالأشكال | ترانزشن بالماسك: دائرة أو معيّن أو مربع أو نجمة أو ساعة أو ستائر أو انقسام. |
| | البكسلة | أظهر الطبقة من بكسلات كبيرة أو فكّكها إليها. |
| **التفاعل** | مؤشر الفأرة | مؤشر متحرك ينتقل إلى طبقاتك وينقر عليها. |
| | التمرير | تكبر الطبقات أو تميل أو تتحرك عند اقتراب المؤشر. |
| | تكبير ذكي | تكبير إلى أي نقطة في الشاشة ثم العودة. |
| | تسليط الضوء | عتّم وموّه كل شيء ما عدا الطبقات اللي تختارها. |
| **المظهر** | الزجاج | بطاقة زجاجية ضبابية خلف أي طبقة. |
| | التدرج اللوني | املأ النصوص أو الأشكال بتدرج خطي أو دائري. |
| | الظل | ظل واقعي ناعم من طبقتين. |
| **أدوات مساعدة** | التنعيم الذكي | تحكّم بسرعة المفاتيح المحددة بمنحنى بيزيه. |
| | التكرار | كرّر المفاتيح: دوريًا أو ذهابًا وإيابًا أو تراكميًا. |
| | نقطة الارتكاز | انقل نقطة الارتكاز بدون ما تتحرك الطبقة. |

## حل المشاكل

- **ويندوز يعرض تحذير «Windows protected your PC» عند تشغيل ملف التثبيت:** اضغط More info ثم Run anyway (الملف غير موقّع لأنه مجاني ومفتوح المصدر).
- **الماك يرفض يفتح `Install-macOS.command`:** شوف الخطوة 3 في تثبيت الماك، أو استخدم طريقة Terminal.
- **اللوحة ما تظهر في Window ‹ Extensions:** شغّل ملف التثبيت (`Install-Windows.bat` أو `Install-macOS.command`) مرة ثانية وأعد تشغيل أفتر إفكتس.
- **رسالة «تعذّر تحميل سكربت SaaSFlow»:** أعد تشغيل أفتر إفكتس.
- **الأدوات الجديدة تعطي خطأ بعد التحديث:** اقفل أفتر إفكتس وافتحه من جديد (اللوحة تحاول تعيد تحميل السكربت الجديد تلقائيًا).
- **الإزالة:** `Uninstall-Windows.bat` أو `Uninstall-macOS.command`. الطبقات اللي حرّكتها تبقى شغالة لأن تعابيرها ما تحتاج اللوحة.

## عن مستقبل CEP

اللوحة مبنية على CEP، وهو نظام الإضافات الحالي في أفتر إفكتس. أعلنت أدوبي أن إضافات UXP بتوصل لأفتر إفكتس رسميًا في الربع الثاني 2027، وأن لوحات CEP بتتعطل افتراضيًا في ديسمبر 2028 (يقدر المستخدم يشغلها يدويًا)، وبتنشال من البرنامج ابتداءً من ديسمبر 2029. يعني SaaSFlow يشتغل على الإصدارات الحالية، وقبل ديسمبر 2028 يحتاج نسخة UXP. المصادر: [Adobe UXP Migration Center](https://developer.adobe.com/uxp/migration-center/) و[إعلان أدوبي في المنتدى](https://community.adobe.com/announcements-532/after-effects-is-adding-uxp-plugin-support-public-beta-now-open-1656525).

</div>

---

## English

**Free motion toolkit for After Effects — for SaaS, UI and Arabic text.**

SaaSFlow is an After Effects panel with **35 tools** for animating app interfaces and text. Every tool has a **live preview** inside the panel that animates continuously, and a **live link** with your composition: once a tool is applied, every change in the panel updates the layer straight away.

- Free for everyone: no license, activation or account.
- Arabic and English interface (the «ع / EN» button), dark and light themes.
- Built for Arabic text: letters stay joined in the preview, and motion follows the text direction (right to left) automatically.
- Every tool builds expressions driven by Effect Controls, so your project renders anywhere, even without SaaSFlow installed.

### What's new in 1.1

**1.1.1:** fix: every tool outside the Text category turned text and shape layers away in After Effects with "Select one or more layers first". They work on them now.

- **12 new tools:** Path Draw, Follow Path, Shape Reveal (mask transitions), Pixelate, and **8 Quick FX**: Pulse, Swing, Spin, Blink, Jelly, Glitch, Neon and Shine.
- **One-click apply:** the ⚡ button on every tool card applies the tool to the selected layers with your last settings (or the defaults), without opening it.
- **Search everything:** the 🔍 button at the top of the panel finds any tool, or any setting inside a tool.
- **Motion blur** for every motion tool, with a strength slider.
- **Carousel:** new cover flow, stack and wheel styles, plus an active item, steps, direction, focus scale and depth blur.
- Every tool works on layers that start mid-timeline or are trimmed.
- The preview stays put; only the settings scroll.

### Install

**One file for Windows and macOS:** [`dist/SaaSFlow-1.1.1.zip`](dist/SaaSFlow-1.1.1.zip) holds the same panel and an installer for each system.

**Windows:** extract the ZIP, close After Effects and run `Install-Windows.bat`. Then open **Window › Extensions › SaaSFlow**.

**macOS (Intel and Apple Silicon):** double-click the ZIP to extract it, close After Effects and double-click `Install-macOS.command`. Then open **Window › Extensions › SaaSFlow**.

- If macOS says it could not verify the file (macOS 15 and later): click **Done**, open **System Settings › Privacy & Security**, scroll down and click **Open Anyway**, then **Open**. On macOS 14 and earlier: right-click the file › **Open**.
- If macOS asks to let Terminal open your Downloads folder, click **Allow**.
- Without any warning: open **Terminal**, type `bash` and a space, drag `Install-macOS.command` into the window and press Return.

**Updating from an earlier version:** the same steps. The installer replaces the old version, and layers you animated with it keep working.

**Manually:** copy the `com.saasflow.ae` folder to `%APPDATA%\Adobe\CEP\extensions\` (macOS: `~/Library/Application Support/Adobe/CEP/extensions/`) and set `PlayerDebugMode` = `1` (a string value) under `HKEY_CURRENT_USER\Software\Adobe\CSXS.12` (macOS: `defaults write com.adobe.CSXS.12 PlayerDebugMode 1`), and the same for the neighbouring CSXS numbers.

Requires After Effects 2022 or later, on Windows or macOS (Intel or Apple Silicon).

### Use

1. Select one or more layers.
2. Pick a tool. The preview runs all the time; with a text layer selected it shows your own text.
3. Adjust the settings and watch the preview.
4. Click **Apply**. The layer is now linked ("Live link"): every change in the panel updates it immediately.
5. **On** switches the rig off and on; **Remove** takes it away and restores the layer.

In a hurry? The ⚡ button on a tool card applies it straight away.

Drag the points (zoom focus, cursor start point, carousel pins) directly on the preview. For Arabic text, set After Effects' text engine to *South Asian and Middle Eastern* (Edit › Preferences › Type; on macOS: After Effects › Settings or Preferences › Type).

Path Draw needs a shape layer; for text, use Layer › Create › Create Shapes from Text first. For Follow Path, select the layers, then last a shape layer with a pen path (or a layer with a mask): the layers travel along it. With no path in the selection, it adds a "SaaSFlow Path" layer with a ready-made curve that you can reshape with the Pen tool.

### Tools

| Category | Tools |
|---|---|
| Text | Text Animation (12 styles), Typing, Exploder, Counter |
| Animate | UI Sequence, Bounce, Carousel, Auto In-Out, Float, Shake, Path Draw, Follow Path |
| Quick FX | Pulse, Swing, Spin, Blink, Jelly, Glitch, Neon, Shine |
| Transitions | Wipe Reveal, Gradient Reveal, Pixel Wipe, Shape Reveal, Pixelate |
| Interaction | Cursor, Hover, Smart Zoom, Spotlight |
| Appearance | Glass, Gradient, Shadow |
| Utilities | Smart Ease, Loop, Anchor Point |

### About CEP

SaaSFlow is a CEP panel. Adobe plans UXP plugins for After Effects to reach general availability in Q2 2027, to disable CEP panels by default in December 2028 (users can turn them back on), and to remove CEP starting December 2029. Sources: [Adobe UXP Migration Center](https://developer.adobe.com/uxp/migration-center/), [Adobe announcement](https://community.adobe.com/announcements-532/after-effects-is-adding-uxp-plugin-support-public-beta-now-open-1656525).

### Develop

```
npm install
npm test           # builds extension/jsx/host.jsx from src/host and runs every tool in a mock After Effects
npm run package    # writes dist/SaaSFlow-<version>.zip
```

- `src/host/` — the ExtendScript host (ES3, ASCII only), one file per tool family; `build/build.mjs` joins them into `extension/jsx/host.jsx` and writes the tool definitions to `extension/js/defs.js`.
- `extension/` — the CEP panel: `index.html`, `css/app.css`, `js/app.js` (UI and live link), `js/tools.js` (catalogue and Arabic labels), `js/preview/` (the live preview engine and one preview per tool), `js/cep.js` (bridge to After Effects, plus a demo host so the panel also runs in a normal browser).
- `test/` — a mock of the After Effects object model and expression engine that applies, updates, reads and removes every tool and evaluates every expression it writes.

To try the panel outside After Effects, serve the `extension` folder (for example `npx http-server extension`) and open `index.html`: it runs against a built-in demo host.

### License

MIT (see `LICENSE`). Fonts: Inter and IBM Plex Sans Arabic, SIL Open Font License 1.1 (see `extension/fonts`).
