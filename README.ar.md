<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio">
</p>

<h1 align="center">Prolog Studio</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.fa.md">فارسی</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.az.md">Azərbaycanca</a> ·
  <b>العربية</b> ·
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  <a href="https://github.com/erkinazizi/PrologIDE/releases/latest"><b>⬇ تنزيل لنظام Mac</b></a>
  &nbsp;·&nbsp; Apple Silicon و Intel &nbsp;·&nbsp; macOS 12 أو أحدث
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Prolog Studio" width="900">
</p>

<div dir="rtl">

بيئة تطوير صغيرة على طراز VS Code للغة برولوغ ([SWI-Prolog](https://www.swi-prolog.org/)) على نظام macOS.

## المزايا

- **محرر برولوغ** مبني على Monaco (المحرر نفسه الموجود في VS Code): تلوين الشيفرة، ومطابقة الأقواس، وعلامات تبويب متعددة، وسمة داكنة وفاتحة
- **طرفية برولوغ مدمجة**: حمّل الملف بـ ⌘R، واكتب الاستعلامات، وتنقّل بين الإجابات بـ `;` تمامًا كما في برولوغ الأصلي؛ ويعمل `read/1` أيضًا
- **إظهار الأخطاء أثناء الكتابة**: يُوضع خط تحت الأخطاء النحوية والمتغيرات المستخدمة مرة واحدة فقط فورًا، وتظهر أخطاء التحميل في الطرفية مع روابط `ملف:سطر` قابلة للنقر
- **إكمال تلقائي وشروح**: المسندات (predicates) التي كتبتها والمسندات المدمجة في SWI-Prolog، مع شرح قصير عند تمرير المؤشر فوقها
- **مستعرض الملفات والمخطط (Outline)**: افتح مجلدًا، وانتقل إلى أي مسند، واضغط ⌘ مع النقر للذهاب إلى تعريفه
- **إيقاف آمن**: يوقف ⌘. الحلقة اللانهائية، ويعيد تشغيل برولوغ ويحمّل ملفك من جديد
- **شاشة إعداد**: إذا لم يكن SWI-Prolog مثبتًا، يوضح لك البرنامج كيفية تثبيته

## التثبيت

١. نزّل الملف **Prolog-Studio-0.1.0-mac.dmg** من [أحدث إصدار](https://github.com/erkinazizi/PrologIDE/releases/latest).

٢. افتح الملف واسحب **Prolog Studio** إلى مجلد **التطبيقات** (Applications).

٣. **التشغيل الأول:** لم تُصادق Apple على هذا الإصدار بعد (notarization)، لذلك يمنع macOS تشغيله في المرة الأولى. انتقل إلى **إعدادات النظام ▸ الخصوصية والأمن** (System Settings ▸ Privacy & Security)، ومرّر للأسفل، ثم انقر **فتح على أي حال** (Open Anyway).
أو نفّذ هذا الأمر في Terminal:

<div dir="ltr">

```bash
xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
```

</div>

٤. إذا لم يكن لديك **SWI-Prolog** (مجاني)، فنزّله من [swi-prolog.org](https://www.swi-prolog.org/download/stable) أو نفّذ:

<div dir="ltr">

```bash
brew install swi-prolog
```

</div>

يعثر عليه Prolog Studio تلقائيًا. وإن لم يعثر عليه، فاستخدم القائمة **Run ▸ Choose swipl Executable…**

## البدء

١. انقر **Open Example** في شاشة الترحيب، أو افتح ملف `.pl` الخاص بك.

٢. اضغط **⌘R** لتحميل الملف.

٣. اكتب استعلامًا في الطرفية، مثل `parent(ali, X).`، ثم اضغط **Enter**.

| المفتاح | الوظيفة |
|---|---|
| ⌘R | حفظ الملف الحالي وتحميله (consult) |
| Enter (في الطرفية) | تنفيذ الاستعلام |
| `;` / `.` (والطرفية فارغة) | الإجابة التالية / إنهاء |
| ⌘. | إيقاف الاستعلام الجاري |
| ⌘Enter (في المحرر) | تنفيذ النص المحدد أو السطر الحالي كاستعلام |
| ⌘/ | تبديل التعليق بـ `%` |
| ⇧⌥F | تنسيق الملف |
| ⌘J / ⌘B | إظهار/إخفاء الطرفية / الشريط الجانبي |
| ⌘ + نقر | الانتقال إلى تعريف المسند |
| ↑ / ↓ (في الطرفية) | سجل الاستعلامات |

أثناء تشغيل استعلام يتغير مؤشر الطرفية إلى `|:`، وكل ما تكتبه هناك يُرسل إلى `read/1` في برنامجك.

## للمطورين

شرح تشغيل الشيفرة المصدرية وبناء ملف التثبيت وبنية المشروع موجود في [ملف README الإنجليزي](README.md#development).

## الترخيص

[MIT](LICENSE) © 2026 Erkin Azizi

</div>
