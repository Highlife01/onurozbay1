# SEO-CRAWL-COST — Tarama Bütçesi, Firestore Okuma ve Bulut Maliyet Analizi

## Statik Hosting ve Bot Maliyeti
- **Ana site tamamen statik HTML’dir:** Bot taramaları (Googlebot, Bingbot, OAI-SearchBot, PerplexityBot, ClaudeBot, GPTBot) **Cloud Function veya SSR çalıştırmaz**; Firebase Hosting CDN üzerinden doğrudan hizmet verilir.
- **İstemci CMS okuma optimizasyonu (`cms-sync.js?v=5`):**
  - Ziyaretçi yalnızca **1 tek paket belge** (`settings/onurozbay_public_bundle`) okur + **10 dakikalık `localStorage` TTL önbelleği** (`oz_cms_bundle_v1`) kullanır.
  - Önceki durumda anasayfada 10 HTTP isteği (`AID=26`) yapılırken tek paket yapısıyla tek oturuma indirildi; `/hizmetler` ve `/sss` gibi alt geçişlerde **0** Firestore isteği doğrulandı.
- **CDN Cache İyileştirmeleri (`firebase.json`):**
  - `/assets/img/**`, `/assets/pdf/**` → `max-age=604800, stale-while-revalidate=86400` (7 gün + SWR).
  - `/assets/css/**`, `/assets/js/**` → `max-age=86400, stale-while-revalidate=3600` (1 gün + SWR).
  - `/robots.txt` → `no-cache` (kural güncellemelerinin hızlı yansıması için).
  - `/dashboard` ve `/yazi` → `no-cache` + `X-Robots-Tag`.
- **Sonsuz URL / Facet tuzağı:** Sitede sunucu taraflı filtre/arama kombinasyon URL’leri veya takvim arşivleri üretilmez; `sitemap.xml` yalnızca **32** kanonik URL içerir.

## Yönetim Paneli (Dashboard v19) Okuma & Function Maliyeti
- **Canlı `onSnapshot` dinleyicileri:** 8 → **2** (`form_submissions` `limit(250)`, `email_logs` `limit(100)`).
- **Statik koleksiyonlar (`profiles`, `courses`, `posts`, `books`, `faqs`, `settings/*`, `mailAccountMeta`):** Sürekli dinleyici yerine tek seferlik `getDocs` + **5 dakikalık `sessionStorage` önbelleği** (`oz_dash_cms_v1`).
- **Bundle seed kontrolü:** `oz_cms_bundle_seeded` bayrağı sayesinde sonraki girişlerde `settings/onurozbay_public_bundle` tekrar okunmaz (`-1` okuma / giriş).
- **Lazy `mail-center.js`:** SafirMail açılmadıkça `firebase-functions.js` ve `mail-center.js` yüklenmez.
- **Otomatik arka plan taraması:** `AUTO_POLL_MS = 0` (panel açıkken dakikada 1 boşta Function çağrısı tamamen kaldırıldı); backend `onurozbayMailHourlyScan` saat başı (`0 * * * *`) çalışır ve manuel `↻ Yenile` anlık tarar.
- **Firestore İndeksleri:** `audit_logs`, `form_submissions`, `email_logs` için 3 bileşik indeks `READY` (sıralama kaynaklı tam koleksiyon taraması engellenir).
- **Hosting Sürüm Saklama:** `postdeploy` (`scripts/cleanup-hosting-versions.mjs`) yalnızca son **5** finalized sürümü tutarak depolama maliyetini sabitler.

## Güvenlik & Maliyet Uyarı Notları
- `robots.txt` güvenlik mekanizması değildir; `/dashboard` ve Firestore koleksiyonları gerçek **Firebase Auth + Firestore Security Rules** ile korunur.
- Google Cloud Console üzerinde `onova-9bf07` için aylık bütçe uyarısı (%50 / %80 / %100) tanımlanması önerilir (yetkisiz ücretli/konsol değişikliği yapılmamıştır).
