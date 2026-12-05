# NewsClean

Türkçe · [English](README.md)

NewsClean, Türk haber siteleri için bir Chrome reklam engelleyicidir. Reklam isteklerini
yüklenmeden durdurur; geride kalan boş kutuları, "reklam" etiketlerini ve kalıntıları
gizler. Üç site için elle yazılmış ve her sürümden önce kontrol edilen kurallar vardır:
**haberler.com**, **sozcu.com.tr** ve **haberturk.com**. Diğer bütün sitelerde
reklamları iki herkese açık listeyle engeller.

Hiçbir veri toplamaz, hiçbir yere bir şey göndermez. Bir sunucusu yoktur.

NewsClean bağımsız, açık kaynaklı bir projedir. Üzerinde çalıştığı haber sitelerinin
hiçbiriyle bağı yoktur ve onlar tarafından desteklenmez.

## Ne yapar

- **Reklam isteklerini engeller.** [EasyList](https://easylist.to/) ve
  [AdGuard Türkçe filtresi](https://github.com/AdguardTeam/AdGuardFilters) kullanılır;
  bunlara projenin Türk haber siteleri için yazdığı kurallar eklenir.
- **Reklamların bıraktığı kutuları gizler.** Hedef sitelerde bu, sayfa çizilmeden önce
  olur; ekranda hiçbir şey bir an görünüp kaybolmaz.
- **Tek bir sitede kapatılabilir.** Bir site sorun çıkarırsa eklentinin menüsünden o
  sitede kapatabilirsiniz. Ayarlar sayfası bu siteleri listeler.
- **Kaç istek engellediğini gösterir.** Sayı, eklentinin simgesinde görünür.
- **Kendi kurallarınızı ekleyebilirsiniz.** "Bu sayfada bir şeyi gizle"ye basıp kutuyu
  seçin ya da ayarlar sayfasında bir web adresini engelleyin. Kurallarınızı bir dosyaya
  kaydedip yeniden yükleyebilirsiniz.

## Kurulum

- **Chrome Web Mağazası:** Bağlantı, ilk incelemeden sonra eklenecek.
- **Kaynaktan:** `npm ci`, ardından `npm run build`. Sonra `chrome://extensions`
  sayfasında "Geliştirici modu"nu açıp "Paketlenmemiş öğe yükle" ile `dist` klasörünü
  seçin.

Bilgisayarda Chrome 120 ya da daha yenisi gerekir.

## Neden bütün sitelere erişim istiyor

Kurarken Chrome "Tüm web sitelerindeki tüm verilerinizi okuma ve değiştirme" uyarısını
gösterir. Her sitede reklam engellemek bu erişimi gerektirir: engelleme kuralları ve
gizleme stil dosyaları açtığınız her sayfaya uygulanmalıdır. NewsClean bu erişimi
yalnızca istekleri engellemek ve kutuları gizlemek için kullanır. Sayfa içeriğini okumaz,
ziyaret ettiğiniz siteleri kaydetmez, hiçbir yere bir şey göndermez.

İzinler ve ne için kullanıldıkları:

| İzin | Ne için |
|---|---|
| Bütün sitelere erişim | Engelleme kurallarını ve gizleme stil dosyalarını her sayfaya uygulamak |
| `declarativeNetRequest` | Reklam isteklerini listelerdeki kurallarla Chrome'un kendisine engelletmek |
| `scripting` | Gizleme stil dosyalarını ve siz başlattığınızda öğe seçiciyi uygulamak |
| `storage` | Kapattığınız siteleri ve kendi kurallarınızı yalnızca bilgisayarınızda hatırlamak |

## Hiçbir veri toplamadığı nasıl kontrol edilir

- **Ağ kodu yoktur.** Eklentinin kodunda `fetch(`, `XMLHttpRequest`, `WebSocket` ya da
  `sendBeacon` geçerse build başarısız olur ([tools/checks.ts](tools/checks.ts)).
  Projede bir şey indiren tek bölüm, geliştiricinin bilgisayarında çalışan liste
  güncelleme betiğidir; bu betik eklentide yer almaz.
- **Paket okunabilir.** Kod küçültülmez ya da karartılmaz; kurulu dosyalar olduğu gibi
  okunabilir.
- **Paket bu depodan yeniden üretilebilir.** Engelleme listeleri depoya kaydedilir
  ([lists/](lists/)); aynı commit her zaman aynı paketi üretir.
- **Ayarlarınız bilgisayarınızda kalır.** Chrome'un yerel eklenti depolamasında tutulur,
  eşitlenmez.

Gizlilik açıklamasının tamamı: [PRIVACY.md](PRIVACY.md).

## Sorun bildirmek

Bir reklam geçerse ya da bir sayfa bozulursa
[site sorunu formu](https://github.com/dk-d3v/NewsClean/issues/new/choose) ile bir
kayıt açın. Üç hedef siteyle ilgili bildirimler 7 gün içinde düzeltilir; düzeltmeler
beklerken en az iki haftada bir yeni sürüm çıkar.

## Kural katkısı

Kurallar [rules/](rules/) klasöründedir, her hedef site için bir dosya. Nasıl yazılıp
kontrol edildiği: [docs/rule-authoring.md](docs/rule-authoring.md). Tasarım
[docs/](docs/) klasöründe anlatılır.

## Teşekkürler

NewsClean şu herkese açık listeleri değiştirmeden içerir; yazarlarına teşekkürler:

- [EasyList](https://easylist.to/): EasyList yazarları; GPL-3.0-or-later ya da
  CC BY-SA 3.0.
- [AdGuard Türkçe filtresi](https://github.com/AdguardTeam/AdGuardFilters): AdGuard
  Software Ltd ve AdGuard Filters katkıcıları; GPL-3.0.

Ayrıntılar: [lists/README.md](lists/README.md).

## Lisans

GPL-3.0. Bkz. [LICENSE](LICENSE).
