<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio">
</p>

<h1 align="center">Prolog Studio</h1>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.fa.md">فارسی</a> ·
  <b>Türkçe</b> ·
  <a href="README.az.md">Azərbaycanca</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  macOS için <a href="https://www.swi-prolog.org/">SWI-Prolog</a> ile çalışan, VS Code tarzında küçük bir geliştirme ortamı.
</p>

<p align="center">
  <a href="https://github.com/erkinazizi/PrologIDE/releases/latest"><b>⬇ Mac için indir</b></a>
  &nbsp;·&nbsp; Apple Silicon ve Intel &nbsp;·&nbsp; macOS 12 ve üzeri
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Prolog Studio" width="900">
</p>

---

## Özellikler

- **Prolog editörü**: VS Code'un editörü olan Monaco üzerine kurulu; sözdizimi renklendirme, parantez eşleştirme, sekmeler, koyu ve açık tema
- **Dahili Prolog konsolu**: dosyayı ⌘R ile yükleyin, sorgu yazın ve gerçek Prolog'daki gibi `;` ile cevaplar arasında ilerleyin; `read/1` de çalışır
- **Yazarken hata gösterimi**: sözdizimi hataları ve yalnızca bir kez kullanılan değişkenlerin altı anında çizilir; yükleme hataları konsolda tıklanabilir `dosya:satır` bağlantılarıyla görünür
- **Otomatik tamamlama ve belgeler**: kendi yüklemleriniz (predicate) ve SWI-Prolog'un yerleşik yüklemleri, üzerine gelindiğinde imza ve kısa açıklamayla
- **Gezgin ve ana hat (outline)**: bir klasör açın, herhangi bir yükleme atlayın, ⌘ + tıklama ile tanımına gidin
- **Güvenli durdurma**: ⌘. sonsuz döngüyü durdurur, Prolog'u yeniden başlatır ve dosyanızı tekrar yükler
- **Kurulum ekranı**: SWI-Prolog yüklü değilse uygulama nasıl kuracağınızı gösterir

## Kurulum

1. **Prolog-Studio-0.1.0-mac.dmg** dosyasını [son sürümden](https://github.com/erkinazizi/PrologIDE/releases/latest) indirin.
2. Dosyayı açın ve **Prolog Studio**'yu **Uygulamalar** (Applications) klasörüne sürükleyin.
3. **İlk açılış:** bu sürüm henüz Apple tarafından onaylanmadığı (notarize) için macOS ilk seferde açılmasını engeller.
   **Sistem Ayarları ▸ Gizlilik ve Güvenlik** bölümüne gidin, aşağı kaydırın ve **Yine de Aç** düğmesine tıklayın.
   <details><summary>Ya da Terminal ile</summary>

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
   ```
   </details>
4. Yüklü değilse **SWI-Prolog**'u (ücretsiz) kurun: [swi-prolog.org](https://www.swi-prolog.org/download/stable) adresinden indirin ya da şunu çalıştırın:
   ```bash
   brew install swi-prolog
   ```
   Prolog Studio onu otomatik olarak bulur. Bulamazsa **Run ▸ Choose swipl Executable…** menüsünü kullanın.

## Başlarken

1. Karşılama ekranında **Open Example**'a tıklayın ya da kendi `.pl` dosyanızı açın.
2. Dosyayı yüklemek için **⌘R**'ye basın.
3. Konsola bir sorgu yazın, örneğin `parent(ali, X).`, ve **Enter**'a basın.

| Tuş | İşlev |
|---|---|
| ⌘R | Geçerli dosyayı kaydet ve yükle (consult) |
| Enter (konsol) | Sorguyu çalıştır |
| `;` / `.` (konsol boşken) | Sonraki cevap / bitir |
| ⌘. | Çalışan sorguyu durdur |
| ⌘Enter (editör) | Seçili metni ya da geçerli satırı sorgu olarak çalıştır |
| ⌘/ | `%` yorumunu aç/kapat |
| ⇧⌥F | Dosyayı düzenle (biçimlendir) |
| ⌘J / ⌘B | Konsolu / kenar çubuğunu göster/gizle |
| ⌘ + tıklama | Yüklemin tanımına git |
| ↑ / ↓ (konsol) | Sorgu geçmişi |

Bir sorgu çalışırken konsol istemi `|:` olarak değişir. Oraya yazdığınız her şey programınızın `read/1` çağrısına gider.

## Geliştiriciler için

Kaynaktan çalıştırma, kurulum dosyası oluşturma ve proje yapısı [İngilizce README](README.md#development) dosyasında anlatılmaktadır.

## Lisans

[MIT](LICENSE) © 2026 Erkin Azizi
