<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio">
</p>

<h1 align="center">Prolog Studio</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <b>فارسی</b> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.az.md">Azərbaycanca</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  <a href="https://github.com/erkinazizi/PrologIDE/releases/latest"><b>⬇ دانلود برای مک</b></a>
  &nbsp;·&nbsp; Apple Silicon و Intel &nbsp;·&nbsp; macOS 12 به بالا
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Prolog Studio" width="900">
</p>

<div dir="rtl">

یک محیط برنامه‌نویسی ساده و شبیه VS Code برای زبان پرولوگ ([SWI-Prolog](https://www.swi-prolog.org/)) روی مک.

## امکانات

- **ویرایشگر پرولوگ** بر پایهٔ Monaco (همان ویرایشگر داخل VS Code): رنگ‌بندی کد، جفت‌کردن پرانتزها، چند تب، تم تیره و روشن
- **کنسول پرولوگ داخلی**: فایل را با ⌘R بارگذاری کنید، query بنویسید و با `;` جواب‌ها را یکی‌یکی ببینید، درست مثل خود پرولوگ. `read/1` هم کار می‌کند.
- **نمایش خطا هنگام تایپ**: زیر خطاهای نحوی و متغیرهایی که فقط یک بار استفاده شده‌اند خط کشیده می‌شود. خطاهای بارگذاری با لینک قابل‌کلیک `فایل:خط` در کنسول نمایش داده می‌شوند.
- **تکمیل خودکار و راهنما**: پیشنهاد predicateهای خودتان و predicateهای داخلی SWI-Prolog، همراه با توضیح کوتاه وقتی موس را روی آن‌ها نگه می‌دارید
- **فهرست فایل‌ها و Outline**: یک پوشه را باز کنید، به هر predicate بپرید، با ⌘ و کلیک به تعریف آن بروید
- **توقف امن**: با ⌘. یک حلقهٔ بی‌پایان متوقف می‌شود و فایل شما دوباره بارگذاری می‌شود
- **صفحهٔ راه‌اندازی**: اگر SWI-Prolog نصب نباشد، برنامه راه نصبش را نشان می‌دهد

## نصب

۱. فایل **Prolog-Studio-0.1.0-mac.dmg** را از [آخرین نسخه (Release)](https://github.com/erkinazizi/PrologIDE/releases/latest) دانلود کنید.

۲. فایل را باز کنید و **Prolog Studio** را به پوشهٔ **Applications** بکشید.

۳. **اجرای اول:** این نسخه هنوز توسط اپل تأیید (notarize) نشده، به همین دلیل macOS بار اول جلوی اجرایش را می‌گیرد. به **System Settings ▸ Privacy & Security** بروید، صفحه را پایین بکشید و روی **Open Anyway** کلیک کنید.
یا در Terminal این دستور را بزنید:

<div dir="ltr">

```bash
xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
```

</div>

۴. اگر **SWI-Prolog** (رایگان) را ندارید، آن را از [swi-prolog.org](https://www.swi-prolog.org/download/stable) دانلود کنید یا در Terminal بزنید:

<div dir="ltr">

```bash
brew install swi-prolog
```

</div>

Prolog Studio آن را خودکار پیدا می‌کند. اگر پیدا نکرد، از منوی **Run ▸ Choose swipl Executable…** آدرسش را بدهید.

## شروع کار

۱. در صفحهٔ خوش‌آمد روی **Open Example** بزنید یا فایل `.pl` خودتان را باز کنید.

۲. **⌘R** را بزنید تا فایل بارگذاری شود.

۳. در کنسول پایین یک query بنویسید، مثلاً `parent(ali, X).`، و **Enter** بزنید.

| کلید | کار |
|---|---|
| ⌘R | ذخیره و بارگذاری (consult) فایل فعلی |
| Enter (در کنسول) | اجرای query |
| `;` / `.` (کنسول خالی) | جواب بعدی / پایان |
| ⌘. | توقف query در حال اجرا |
| ⌘Enter (در ویرایشگر) | اجرای متن انتخاب‌شده یا خط فعلی به‌عنوان query |
| ⌘/ | کامنت کردن با `%` |
| ⇧⌥F | مرتب کردن کد |
| ⌘J / ⌘B | نمایش/پنهان کردن کنسول / نوار کناری |
| ⌘ + کلیک | رفتن به تعریف predicate |
| ↑ / ↓ (در کنسول) | تاریخچهٔ queryها |

وقتی برنامه در حال اجراست، علامت کنسول به `|:` تغییر می‌کند. هر چیزی که آنجا تایپ کنید به `read/1` برنامهٔ شما فرستاده می‌شود.

## برای توسعه‌دهندگان

راهنمای اجرای کد، ساخت فایل نصبی و ساختار پروژه در [README انگلیسی](README.md#development) آمده است.

## مجوز

[MIT](LICENSE) © 2026 Erkin Azizi

</div>
