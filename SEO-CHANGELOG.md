# SEO-CHANGELOG

## 2026-12-27 — Birleştirme (`159f8f0`), Git Push ve Canlı Firebase Deploy
- **Birleştirildi:** `origin/main` (`04474b5`, `d298b69`, `db3550d`) ile yerel `3a9a9c9` (`044606a` + `dashboard v19` + SEO/GEO/AEO paketi) **sıfır özellik kaybıyla** birleştirildi (`159f8f0`).
  - `assets/css/site.css?v=8`: Yüksek kontrast + `[hidden]` + `.footer-onova` + Safir Suite `.footer-credit` + `.oz-reveal` scroll animasyonları.
  - `assets/js/site.js?v=5`: Güvenli Firestore form hata yönetimi + scroll-reveal / progress bar / yayın filtresi animasyonları.
  - `biyografi.html`, `yayinlar.html` ve 10 `yayinlar/*.html`: Yeni `<main>` düzenleri + yerel `/assets/pdf/*.pdf` linkleri + tam SEO/OG/JSON-LD + ONOVA logosu + Safir Suite imzası.
  - `llms-full.txt`: `origin/main` (30.6 KB) sürümü kurtarılan yerel PDF URL’leri ve `entity.jsonld` / `feed.xml` başlığıyla birleştirildi.
  - `sitemap.xml`: 32 URL ve 42 `<image:image>` ile yeniden üretildi.
- **Push & Deploy:** `git push origin main` (`db3550d..159f8f0`) ve `firebase deploy --only hosting,firestore:rules,firestore:indexes --project onova-9bf07` tamamlandı; `postdeploy` 5 finalized sürüm bıraktı (silinen: `0cf5d6e3f868609b`).
- **Canlı doğrulama:** **55/55** kontrol geçti (`50` × `200`, `5` × `404`, `badCount: 0`).

## 2026-12-27 — Teknik SEO, GEO, AEO ve Performans Denetim Paketi
- **Eklendi:** [seo.config.json](seo.config.json) — tek merkezi kanonik domain, marka, dil (`tr-TR`), NAP, `sameAs`, `noindexPaths` ve entegrasyon durum konfigürasyonu (uydurma tracking ID yok).
- **Eklendi:** [scripts/seo-audit.mjs](scripts/seo-audit.mjs) — 35 HTML dosyası, canonical, H1, title/description, OG/Twitter, JSON-LD `@id` bütünlüğü, dahili linkler, görsel `alt`/`width`/`height`/dosya varlığı, eski WordPress/`web.app`/`localhost` sızıntıları, `robots.txt`, `sitemap.xml` ve GEO dosyalarını kontrol eden sıfır bağımlılıklı CI aracı.
- **Eklendi:** [scripts/generate-sitemap.mjs](scripts/generate-sitemap.mjs) — `git log` gerçek tarihlerinden (`lastmod`) ve yerel olarak doğrulanan görsellerden `sitemap.xml` üreten betik.
- **Eklendi:** [package.json](package.json) — `seo:audit`, `seo:audit:strict`, `seo:sitemap`, `cleanup:hosting` komutları.
- **Düzeltildi:** [yazi.html](yazi.html) — boş dinamik yazı şablonu `index, follow` yerine `noindex, follow` yapıldı.
- **Güncellendi:** [robots.txt](robots.txt) — `Googlebot`, `Googlebot-Image`, `Googlebot-Video`, `Bingbot`, `Applebot`, `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `PerplexityBot`, `GPTBot`, `ClaudeBot`, `Claude-Web`, `Google-Extended`, `Applebot-Extended` ayrı bloklarla yapılandırıldı.
- **Güncellendi:** 13 HTML sayfasının (`7 hizmet`, `iletisim`, `kvkk`, `yayinlar`, `yazilar`, `acil-durum-yonetim-sistemi`, `war-gaming`) `description`, `og:description` ve `twitter:description` alanları 140–155 karakter aralığına optimize edildi.
- **Güncellendi:** [index.html](index.html) ve [biyografi.html](biyografi.html) hero portrelerine `fetchpriority="high" decoding="async"` eklendi.
- **Güncellendi:** [llms.txt](llms.txt) — kimlik/görevler, adresler, `entity.jsonld`, `feed.xml`, 4 yerel PDF ve 32 kanonik sayfa birleştirildi.
- **Güncellendi:** [firebase.json](firebase.json) — `hosting.ignore` içine `seo.config.json`, `SEO-*.md`, `package.json`, `firestore.indexes.json` eklendi; `/yazi` için `X-Robots-Tag: noindex, follow`, `/assets/img/**` ve `/assets/pdf/**` için 7 günlük, `/assets/css/**` ve `/assets/js/**` için 1 günlük `Cache-Control` tanımlandı.
- **Yeniden üretildi:** [sitemap.xml](sitemap.xml) — 32 URL, 12 `<image:image>`, gerçek `git log` tarihleri (`2026-12-25`).
- **Eklendi:** 10 teknik rapor (`SEO-AUDIT.md` … `SEO-TEST-RESULTS.md`).

## 2026-12-26 — Yönetim Paneli v19 Optimizasyonu (Önceki Oturum, Yerelde)
- [dashboard/index.html](dashboard/index.html), [dashboard/dashboard.js](dashboard/dashboard.js) (`?v=19`), [dashboard/mail-center.js](dashboard/mail-center.js) (`?v=12`): `mail-center.js` lazy-load (`~%53` daha düşük ilk JS), `modulepreload`, 5 dk `sessionStorage` önbelleği, 90 ms debounce + hedefli liste/tablo güncellemesi, `#mc-styles` tek enjeksiyon, `scheduleRender()`, `aria-label` ve `try/catch` sertleştirmeleri.

## 2026-12-25 — Önceki Yerel Commit (`044606a`) ve Uzak Commit’ler (`04474b5`, `d298b69`, `db3550d`)
- Yerel `044606a`: CSP, `Permissions-Policy`, 4 yerel PDF, `cms-sync.js`, `entity.jsonld`, `feed.xml`, `manifest.webmanifest`, `onova-akademi-logo.png`, Firestore read optimizasyonu (`onurozbay_public_bundle`), `firestore.rules`, `firestore.indexes.json`, `functions-mail/`.
- Uzak `origin/main` (henüz yerel ile birleştirilmedi, canlıda yayında): `04474b5` (yayınlar/biyografi düzeni ve scroll animasyonları), `d298b69` (AI crawler & JSON-LD iyileştirmeleri), `db3550d` (Safir Suite footer imzası).
