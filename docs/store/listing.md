# Chrome Web Store listing

The text to paste into the Chrome Web Store developer dashboard for each release, in
Turkish and English, and the answers for its Privacy practices tab. It follows the store
rules noted in [system design section 11.1](../system-design.md#111-chrome-web-store-policy-notes-answer-to-q-8):
the three target sites are named in a sentence that says why, not as a list; the listing
says plainly that NewsClean is not affiliated with them; "ad blocker" appears once, in
the title.

The name and the short description come from the package itself (`extName` and
`extDescription` in `src/_locales/<lang>/messages.json`); keep them in step with this page.

## Store listing tab

**Category:** Privacy & Security
**Languages:** Turkish (primary), English

### Türkçe

**Ad (paketten):** NewsClean – Türk haber siteleri için reklam engelleyici

**Kısa açıklama (paketten):** Türk haber sitelerindeki reklamları ve bıraktıkları
boşlukları kaldırır. Hiçbir veri toplamaz.

**Ayrıntılı açıklama:**

> NewsClean, Türk haber sitelerini reklamsız ve derli toplu okumak için yapılmış bir
> eklentidir. Reklam isteklerini sayfa yüklenmeden durdurur ve reklamların geride
> bıraktığı boş kutuları, "reklam" etiketlerini ve kalıntıları gizler. haberler.com,
> sozcu.com.tr ve haberturk.com için elle yazılmış ve her sürümden önce kontrol edilen
> kurallar içerir; diğer sitelerde EasyList ve AdGuard Türkçe filtresiyle çalışır.
>
> • Reklamlar ekranda bir an bile görünmez: gizleme, sayfa çizilmeden önce uygulanır.
> • Bir site sorun çıkarırsa menüden yalnızca o sitede kapatabilirsiniz.
> • Simgedeki sayı, sayfada engellenen istek sayısını gösterir.
> • Gözden kaçan bir kutuyu "Bu sayfada bir şeyi gizle" ile seçip kalıcı olarak
>   gizleyebilirsiniz; kurallarınızı dosyaya kaydedip yükleyebilirsiniz.
>
> Hiçbir veri toplamaz ve hiçbir yere bir şey göndermez. Ayarlarınız yalnızca
> bilgisayarınızda saklanır. Kaynak kodu herkese açıktır (GPL-3.0):
> https://github.com/dk-d3v/NewsClean
>
> Neden bütün sitelere erişim istiyor? Engelleme kuralları ve gizleme stil dosyaları
> açtığınız her sayfaya uygulanabilsin diye. Bu erişim yalnızca reklamları engellemek ve
> kutularını gizlemek için kullanılır; sayfa içeriği okunmaz, ziyaret ettiğiniz siteler
> kaydedilmez.
>
> NewsClean bağımsız bir açık kaynak projesidir; adı geçen haber sitelerinin hiçbiriyle
> bağı yoktur.

### English

**Name (from the package):** NewsClean – Ad blocker for Turkish news sites

**Short description (from the package):** Removes ads, and the gaps they leave, from
Turkish news sites. Collects nothing.

**Detailed description:**

> NewsClean is made for reading Turkish news sites without ads and without the clutter
> they leave. It stops ad requests before the page loads and hides the empty boxes,
> "advertisement" labels and leftovers that blocked ads leave behind. It carries
> hand-written rules, checked before every release, for haberler.com, sozcu.com.tr and
> haberturk.com; on other sites it works with EasyList and the AdGuard Turkish filter.
>
> • Ads never flash on screen: hiding is applied before the page is drawn.
> • If a site misbehaves, switch NewsClean off for that site alone from its menu.
> • The number on the icon shows how many requests were blocked on the page.
> • Pick a box that slipped through with "Hide something on this page" and it stays
>   hidden; save your rules to a file and load them again.
>
> It collects nothing and sends nothing anywhere. Your settings stay on your computer.
> The source code is public (GPL-3.0): https://github.com/dk-d3v/NewsClean
>
> Why does it ask for access to all sites? So that its block rules and hiding
> stylesheets apply on every page you open. That access is used only to block ads and
> hide their boxes; page content is not read and the sites you visit are not recorded.
>
> NewsClean is an independent open-source project, not affiliated with any of the news
> sites named above.

### Images

| Asset | Size | File |
|---|---|---|
| Icon | 128 × 128 | `src/icons/icon-128.png` (in the package) |
| Screenshots | 1280 × 800 | `docs/store/screenshots/` |
| Small promo tile | 440 × 280 | `docs/store/promo/` |

The screenshots show NewsClean's own interface on a neutral page, not the target sites'
content, whose photos and articles belong to their publishers.

## Privacy practices tab

**Single purpose description:**

> Blocks ads and hides the empty spaces they leave on web pages, with extra rules for
> Turkish news sites.

**Permission justifications:**

| Permission | Justification |
|---|---|
| Host permission `<all_urls>` | Ads appear on every site; the static block rules and the hiding stylesheets must apply to any page the user opens. The access is used only to block ad requests and hide ad boxes. |
| `declarativeNetRequest` | Chrome blocks ad requests itself from the rulesets in the package (EasyList, AdGuard Turkish filter, project rules) and from the user's own block rules and per-site switch. |
| `scripting` | Registers the hiding stylesheets for all pages and the target sites, and injects the element picker into the active tab when the user starts it. |
| `storage` | Keeps, in local storage only, the sites where the user switched blocking off and the user's own rules. |

**Are you using remote code?** No, I am not using remote code. All code and all rules are
in the package; nothing is fetched at run time.

**Data usage:** tick none of the data types. NewsClean does not collect or transmit any
user data. The list of switched-off sites and the user's own rules are stored only on the
user's device and never leave it; this is described in the privacy policy.

**Certifications:** tick all three (no selling or transfer of user data to third parties
outside the approved use cases; no use or transfer for purposes unrelated to the single
purpose; no use or transfer to determine creditworthiness or for lending).

**Privacy policy URL:** https://github.com/dk-d3v/NewsClean/blob/main/PRIVACY.md

## Distribution tab

Public; all regions. Free.
