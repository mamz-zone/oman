# SaaSFlow

<div dir="rtl">

**أدوات موشن مجانية لأفتر إفكتس — للتطبيقات والواجهات والنصوص العربية.**

لوحة (Panel) لأفتر إفكتس فيها **23 أداة** لتحريك واجهات التطبيقات والنصوص، مع **معاينة حية** داخل اللوحة تتحرك على طول، و**ربط مباشر** مع الكومب: بعد ما تطبّق الأداة، أي تعديل في اللوحة يتحدّث على الطبقة فورًا.

- مجانية بالكامل للجميع: بدون ترخيص ولا تفعيل ولا حساب.
- الواجهة بالعربي والإنجليزي (زر «ع / EN»)، ووضع داكن وفاتح.
- مصممة للنص العربي: الحروف تبقى متصلة في المعاينة، واتجاه الحركة يتبع اتجاه النص تلقائيًا (من اليمين لليسار).
- كل أداة تبني تعابير (Expressions) يتحكم بها Effect Controls. يعني ملف المشروع يشتغل عند أي شخص حتى لو ما عنده الإضافة.

</div>

![SaaSFlow panel](docs/panel.png)

<div dir="rtl">

## التثبيت

**ويندوز**

1. حمّل الملف [`dist/SaaSFlow-1.0.0.zip`](dist/SaaSFlow-1.0.0.zip) وفكّ الضغط.
2. اقفل أفتر إفكتس، ثم شغّل `Install-Windows.bat` (دبل كليك).
3. افتح أفتر إفكتس، ومن القائمة: **Window ‹ Extensions ‹ SaaSFlow**.

**ماك:** شغّل `Install-macOS.command` (أول مرة: كليك يمين ‹ Open).

**يدويًا:** انسخ مجلد `com.saasflow.ae` إلى `%APPDATA%\Adobe\CEP\extensions\`، وأضف القيمة `PlayerDebugMode` = `1` (نوع String) في `HKEY_CURRENT_USER\Software\Adobe\CSXS.12` (وكرّرها لأرقام CSXS القريبة مثل 11 و13).

المتطلبات: أفتر إفكتس 2022 أو أحدث (ويندوز أو ماك).

## طريقة الاستخدام

1. حدّد طبقة أو أكثر في التايملاين.
2. اختر أداة من اللوحة. المعاينة تشتغل على طول، وإذا كانت الطبقة المحددة نصًا تعرض نصّك نفسه.
3. عدّل الإعدادات وشوف النتيجة مباشرة في المعاينة.
4. اضغط **«تطبيق»**. الحين الطبقة مربوطة (يظهر «ربط مباشر»): أي تعديل في اللوحة يتحدّث في الكومب فورًا.
5. زر **«مفعّل»** يوقف الأداة أو يشغلها، و**«إزالة»** يشيلها ويرجّع الطبقة مثل ما كانت.

نصائح:

- النقاط (مثل مركز التكبير أو نقطة بداية المؤشر) تسحبها بالماوس داخل شاشة المعاينة.
- «البدء من مؤشر الوقت»: الحركة تبدأ من مكان مؤشر الوقت الحالي في التايملاين.
- تقدر تعدّل القيم من Effect Controls مباشرة، واللوحة تقرأها وتتحدّث.
- للنص العربي: خلّ محرك النصوص في أفتر إفكتس على **South Asian and Middle Eastern** من Edit ‹ Preferences ‹ Type، ثم أعد التشغيل.

## الأدوات

| | الأداة | وش تسوي |
|---|---|---|
| **النصوص** | تحريك النص | حرّك الحروف أو الكلمات أو الأسطر بأنماط جاهزة (12 نمط). |
| | الكتابة الآلية | كتابة آلية بمؤشر وامض وإيقاع بشري طبيعي. |
| | تفجير النص | بعثرة الحروف في كل اتجاه أو تجميعها من القطع. |
| | العدّاد | عدّاد أرقام بفواصل وبادئة ولاحقة وأرقام عربية (٠١٢٣). |
| **الحركة** | تتابع الواجهة | إظهار عناصر الواجهة واحدًا تلو الآخر (بالترتيب، عكسي، من اليمين، عشوائي…). |
| | الارتداد | ظهور نابض أو سقوط أو انزلاق، أو ارتداد بعد مفاتيحك. |
| | الدوّار | تدوير البطاقات في حلقة ثلاثية الأبعاد أو على خط منحني. |
| | دخول وخروج تلقائي | دخول وخروج يتبعان بداية الطبقة ونهايتها تلقائيًا. |
| | الطفو | حركة طفو هادئة ومتكررة تمنح العناصر حيوية. |
| | الاهتزاز | اهتزاز رسالة خطأ أو صدمة أو اهتزاز مستمر. |
| **الانتقالات** | كشف بالمسح | اكشف أي طبقة بمسح ناعم أو بكتلة لونية. |
| | كشف متدرج | كشف ناعم بحافة متوهجة بلونين. |
| | مسح بكسلي | مسح بكسلي بحافة متعرجة ومضيئة. |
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
- **اللوحة ما تظهر في Window ‹ Extensions:** شغّل `Install-Windows.bat` مرة ثانية وأعد تشغيل أفتر إفكتس.
- **رسالة «تعذّر تحميل سكربت SaaSFlow»:** أعد تشغيل أفتر إفكتس.
- **الإزالة:** `Uninstall-Windows.bat`. الطبقات اللي حرّكتها تبقى شغالة لأن تعابيرها ما تحتاج اللوحة.

## عن مستقبل CEP

اللوحة مبنية على CEP، وهو نظام الإضافات الحالي في أفتر إفكتس. أعلنت أدوبي أن إضافات UXP بتوصل لأفتر إفكتس رسميًا في الربع الثاني 2027، وأن لوحات CEP بتتعطل افتراضيًا في ديسمبر 2028 (يقدر المستخدم يشغلها يدويًا)، وبتنشال من البرنامج ابتداءً من ديسمبر 2029. يعني SaaSFlow يشتغل على الإصدارات الحالية، وقبل ديسمبر 2028 يحتاج نسخة UXP. المصادر: [Adobe UXP Migration Center](https://developer.adobe.com/uxp/migration-center/) و[إعلان أدوبي في المنتدى](https://community.adobe.com/announcements-532/after-effects-is-adding-uxp-plugin-support-public-beta-now-open-1656525).

</div>

---

## English

**Free motion toolkit for After Effects — for SaaS, UI and Arabic text.**

SaaSFlow is an After Effects panel with **23 tools** for animating app interfaces and text. Every tool has a **live preview** inside the panel that animates continuously, and a **live link** with your composition: once a tool is applied, every change in the panel updates the layer straight away.

- Free for everyone: no license, activation or account.
- Arabic and English interface (the «ع / EN» button), dark and light themes.
- Built for Arabic text: letters stay joined in the preview, and motion follows the text direction (right to left) automatically.
- Every tool builds expressions driven by Effect Controls, so your project renders anywhere, even without SaaSFlow installed.

### Install

**Windows:** download [`dist/SaaSFlow-1.0.0.zip`](dist/SaaSFlow-1.0.0.zip), extract it, close After Effects and run `Install-Windows.bat`. Then open **Window › Extensions › SaaSFlow**.

**macOS:** run `Install-macOS.command` (the first time: right-click › Open).

**Manually:** copy the `com.saasflow.ae` folder to `%APPDATA%\Adobe\CEP\extensions\` (macOS: `~/Library/Application Support/Adobe/CEP/extensions/`) and set `PlayerDebugMode` = `1` (a string value) under `HKEY_CURRENT_USER\Software\Adobe\CSXS.12` (macOS: `defaults write com.adobe.CSXS.12 PlayerDebugMode 1`), and the same for the neighbouring CSXS numbers.

Requires After Effects 2022 or later.

### Use

1. Select one or more layers.
2. Pick a tool. The preview runs all the time; with a text layer selected it shows your own text.
3. Adjust the settings and watch the preview.
4. Click **Apply**. The layer is now linked ("Live link"): every change in the panel updates it immediately.
5. **On** switches the rig off and on; **Remove** takes it away and restores the layer.

Drag the points (zoom focus, cursor start point, carousel pins) directly on the preview. For Arabic text, set After Effects' text engine to *South Asian and Middle Eastern* (Edit › Preferences › Type).

### Tools

| Category | Tools |
|---|---|
| Text | Text Animation (12 styles), Typing, Exploder, Counter |
| Animate | UI Sequence, Bounce, Carousel, Auto In-Out, Float, Shake |
| Transitions | Wipe Reveal, Gradient Reveal, Pixel Wipe |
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
