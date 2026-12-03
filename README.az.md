<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio">
</p>

<h1 align="center">Prolog Studio</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.fa.md">فارسی</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <b>Azərbaycanca</b> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  macOS üçün <a href="https://www.swi-prolog.org/">SWI-Prolog</a> ilə işləyən, VS Code üslubunda kiçik proqramlaşdırma mühiti.
</p>

<p align="center">
  <a href="https://github.com/erkinazizi/PrologIDE/releases/latest"><b>⬇ Mac üçün yüklə</b></a>
  &nbsp;·&nbsp; Apple Silicon və Intel &nbsp;·&nbsp; macOS 12 və daha yeni
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Prolog Studio" width="900">
</p>

---

## İmkanlar

- **Prolog redaktoru**: VS Code-un redaktoru olan Monaco əsasında; sintaksis rənglənməsi, mötərizə uyğunlaşdırması, vərəqlər (tab), tünd və açıq mövzu
- **Daxili Prolog konsolu**: faylı ⌘R ilə yükləyin, sorğu yazın və əsl Prolog-da olduğu kimi `;` ilə cavablar arasında keçin; `read/1` də işləyir
- **Yazarkən xəta göstərilməsi**: sintaksis xətalarının və yalnız bir dəfə istifadə olunan dəyişənlərin altından dərhal xətt çəkilir; yükləmə xətaları konsolda klikləmək mümkün olan `fayl:sətir` keçidləri ilə görünür
- **Avtomatik tamamlama və izahlar**: öz predikatlarınız və SWI-Prolog-un daxili predikatları, üzərinə gələndə qısa izahla
- **Fayl siyahısı və struktur (outline)**: qovluq açın, istənilən predikata keçin, ⌘ + klik ilə tərifinə gedin
- **Təhlükəsiz dayandırma**: ⌘. sonsuz dövrəni dayandırır, Prolog-u yenidən başladır və faylınızı yenidən yükləyir
- **Quraşdırma ekranı**: SWI-Prolog quraşdırılmayıbsa, proqram onu necə quraşdıracağınızı göstərir

## Quraşdırma

1. **Prolog-Studio-0.1.0-mac.dmg** faylını [son buraxılışdan](https://github.com/erkinazizi/PrologIDE/releases/latest) yükləyin.
2. Faylı açın və **Prolog Studio**-nu **Applications** qovluğuna sürüşdürün.
3. **İlk açılış:** bu versiya hələ Apple tərəfindən təsdiqlənmədiyi (notarize) üçün macOS ilk dəfə onun açılmasının qarşısını alır.
   **System Settings ▸ Privacy & Security** bölməsinə keçin, aşağı sürüşdürün və **Open Anyway** düyməsinə basın.
   <details><summary>Və ya Terminal ilə</summary>

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
   ```
   </details>
4. Əgər yoxdursa, **SWI-Prolog**-u (pulsuz) quraşdırın: [swi-prolog.org](https://www.swi-prolog.org/download/stable) saytından yükləyin və ya bunu işə salın:
   ```bash
   brew install swi-prolog
   ```
   Prolog Studio onu avtomatik tapır. Tapmasa, **Run ▸ Choose swipl Executable…** menyusundan istifadə edin.

## Başlanğıc

1. Xoş gəldin ekranında **Open Example** düyməsinə basın və ya öz `.pl` faylınızı açın.
2. Faylı yükləmək üçün **⌘R** basın.
3. Konsolda sorğu yazın, məsələn `parent(ali, X).`, və **Enter** basın.

| Düymə | Nə edir |
|---|---|
| ⌘R | Cari faylı yadda saxla və yüklə (consult) |
| Enter (konsol) | Sorğunu işə sal |
| `;` / `.` (konsol boş olanda) | Növbəti cavab / bitir |
| ⌘. | İşləyən sorğunu dayandır |
| ⌘Enter (redaktor) | Seçilmiş mətni və ya cari sətri sorğu kimi işə sal |
| ⌘/ | `%` şərhini aç/bağla |
| ⇧⌥F | Faylı səliqəyə sal (formatla) |
| ⌘J / ⌘B | Konsolu / yan paneli göstər/gizlət |
| ⌘ + klik | Predikatın tərifinə keç |
| ↑ / ↓ (konsol) | Sorğu tarixçəsi |

Sorğu işləyərkən konsolun işarəsi `|:` olur. Oraya yazdığınız hər şey proqramınızın `read/1` çağırışına göndərilir.

## Tərtibatçılar üçün

Mənbə kodundan işə salma, quraşdırma faylının hazırlanması və layihənin quruluşu [ingilis dilindəki README](README.md#development) faylında izah olunub.

## Lisenziya

[MIT](LICENSE) © 2026 Erkin Azizi
