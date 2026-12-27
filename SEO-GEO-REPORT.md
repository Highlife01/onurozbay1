# SEO-GEO-REPORT — Yapay Zekâ Arama (GEO) ve Cevap Motoru (AEO) Raporu

## Varlık (Entity) ve Bilgi Grafiği Durumu
- **Merkezi Bilgi Grafiği:** [entity.jsonld](entity.jsonld) — 5 düğümlü self-contained JSON-LD (`Person`, `ProfessionalService` + `hasOfferCatalog` + `contactPoint`, `WebSite`, `ItemList` 10 kitap, `ItemList` 4 yerel `DigitalDocument` PDF).
- **Sayfa İçi JSON-LD:** `32/32` indekslenebilir HTML sayfasında geçerli `application/ld+json`, **`0` kırık `@id` referansı**, **`0` geçersiz JSON**.
- **Keşif Bağlantıları:** `<link rel="describedby" type="application/ld+json" href="https://www.onurozbay.com.tr/entity.jsonld">`, `sitemap`, `manifest`, `feed.xml` (RSS) ve `llms.txt`.
- **Uyarı (Canlı):** `origin/main` deploy’u `044606a` öncesine dayandığından canlıda `/entity.jsonld`, `/feed.xml`, `/manifest.webmanifest` ve 4 PDF şu an **`404`**. Birleştirme + deploy sonrası aktif olacaktır.

## Deneysel AI Dosyaları (`llms.txt` ve `llms-full.txt`)
- [llms.txt](llms.txt) — Kimlik/görevler (BCU Bölüm Başkanı, ADAFED Başkanı, ONOVA Akademi Kurucusu), doğrulanmış Adana/İstanbul adresleri, iletişim bilgileri, `entity.jsonld` / `sitemap.xml` / `feed.xml` bağlantıları, 7 hizmet, 10 kitap, 4 yerel PDF ve 6 teknik makale.
- [llms-full.txt](llms-full.txt) — 6 makale teknik özeti ve alıntılama rehberi içeren genişletilmiş referans.
- **Dürüstlük Notu:** `llms.txt` ve `llms-full.txt` deneysel yardımcı dosyalardır; standart HTML/SEO/Schema çalışmalarının yerini almaz ve ChatGPT Search, Google AI Overviews, AI Mode, Gemini, Perplexity, Copilot veya Claude’da görünürlük/alıntılanma garantisi vermez.

## AI Bot Erişim Politikası ([robots.txt](robots.txt))
| Grup | Tarayıcılar | İzin | Kısıt |
|---|---|---|---|
| Geleneksel Arama | `Googlebot`, `Googlebot-Image`, `Googlebot-Video`, `Bingbot`, `Applebot` | `/` (CSS/JS/görseller açık) | `/dashboard` |
| AI Arama & Kullanıcı İsteği | `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `PerplexityBot` | `/` | `/dashboard` |
| AI Eğitim | `GPTBot`, `ClaudeBot`, `Claude-Web`, `Google-Extended`, `Applebot-Extended` | `/` (kurumsal/akademik bilinirlik tercihi) | `/dashboard` |

> İşletme ileride eğitim botlarını kısıtlamak isterse yalnızca `GPTBot`, `ClaudeBot`, `Google-Extended` ve `Applebot-Extended` blokları `Disallow: /` olarak değiştirilip arama botları (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `PerplexityBot`) açık bırakılabilir.

## AEO (Answer Engine Optimization) ve SSR/Statik HTML Gücü
- 32 indekslenebilir sayfanın tamamı **JavaScript kapalıyken de okunabilen statik HTML5** olarak sunulur (boş SPA `<div id="root">` yoktur).
- `yazi.html` (boş dinamik CMS okuyucu kabuğu) `noindex, follow` olarak ayrıştırıldı; böylece ince/boş kabuk sayfasının dizine girmesi engellendi.
- 6 teknik yazı (`kısa kolon`, `yumuşak kat`, `kaç gün sürer`, `riskli çıkarsa`, `fabrika`, `kolon kesilmesi`) ve `/sss` doğrudan soru-cevap yapısındadır.
- **Geliştirme Fırsatı (P2):** Hizmet sayfalarının en üstüne 40–60 kelimelik tek paragraflık *"Kısa cevap"* özeti ve 2–3 satırlık karşılaştırma tabloları eklenmesi AI alıntı netliğini daha da artırır.
