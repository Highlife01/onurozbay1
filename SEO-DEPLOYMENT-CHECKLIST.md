# SEO-DEPLOYMENT-CHECKLIST — Yayın Öncesi Birleştirme ve Konsol Kontrol Listesi

> **Önemli Durum (2026-12-27):** Bu çalışma kapsamında yetkisiz production deploy, DNS değişikliği veya `git push` **yapılmamıştır**.

## 1. Git Branch Birleştirme (Deploy Öncesi Zorunlu!)
Canlı sitede şu an `origin/main` (`04474b5` + `d298b69` + `db3550d`) yayındadır; bu nedenle canlıda `entity.jsonld`, `feed.xml`, `manifest.webmanifest`, 4 PDF ve `cms-sync.js` **`404`**, `/dashboard` ise **`v=7`** durumundadır. Yerelde ise tüm bunlar + `dashboard v19` + yeni SEO paketi hazırdır.

İki dalı **hiçbir özelliği kaybetmeden** birleştirmek için:
1. Yerel uncommitted değişiklikleri güvenli bir dalda veya commit’te kaydedin (`dashboard/`, `seo.config.json`, `scripts/*`, `package.json`, `robots.txt`, `sitemap.xml`, `llms.txt`, `yazi.html`, `firebase.json`, 13 HTML, `SEO-*.md`).
2. `origin/main` içindeki 3 commit’i inceleyerek birleştirin:
   - `04474b5`: `biyografi.html`, `yayinlar.html`, 10 kitap sayfası, `assets/css/site.css` (scroll animasyonları — **yüksek kontrast değişkenleri ve `[hidden] { display: none !important; }` korunmalı!**), `assets/js/site.js`.
   - `d298b69`: AI crawler & JSON-LD güncellemeleri (yerel `seo-audit.mjs --strict` `0/0` sonucu korunmalı).
   - `db3550d`: 33 public sayfada Safir Suite footer imzası (`onova-akademi-logo.png` korunmalı!).
   - `firebase.json`: Yerel CSP + `Permissions-Policy` + `hosting.ignore` + 7 günlük cache başlıkları korunmalı.
3. Birleştirme sonrası çalıştırın:
   - `npm run seo:sitemap`
   - `npm run seo:audit:strict` (`errorCount: 0, warningCount: 0` olmalı)
   - `dashboard/dashboard.js` ve `dashboard/mail-center.js` sözdizimi kontrolü (`node --check`).
4. Onay verdikten sonra deploy:
   - `firebase deploy --only hosting,firestore:rules,firestore:indexes --project onova-9bf07`
   - `postdeploy` otomatik olarak son **5** finalized sürümü koruyacaktır.

## 2. Deploy Sonrası Canlı Doğrulama Adımları
- `https://www.onurozbay.com.tr/entity.jsonld` → `200`, `application/ld+json`
- `https://www.onurozbay.com.tr/feed.xml` → `200`, `application/rss+xml`
- `https://www.onurozbay.com.tr/manifest.webmanifest` → `200`, `application/manifest+json`
- `https://www.onurozbay.com.tr/assets/pdf/balans.pdf` → `200`, `Cache-Control: public, max-age=604800, stale-while-revalidate=86400`
- `https://www.onurozbay.com.tr/yazi` → `X-Robots-Tag: noindex, follow`
- `https://www.onurozbay.com.tr/dashboard` → `dashboard.js?v=19`, `mail-center.js` ilk açılışta istenmiyor
- `https://www.onurozbay.com.tr/seo.config.json` & `/SEO-AUDIT.md` → **`404`** (yayına çıkmamalı!)
- `https://www.onurozbay.com.tr/olmayan-bir-sayfa-test` → **`404`**

## 3. Kullanıcı Erişimi Gerektiren Dış Konsol İşlemleri
1. **Google Search Console:** `https://www.onurozbay.com.tr/` (veya Domain property) doğrulayın ve `https://www.onurozbay.com.tr/sitemap.xml` gönderin.
2. **Bing Webmaster Tools & IndexNow:** Doğrulama ekleyin; istenirse `seo.config.json` içine gerçek IndexNow anahtarı tanımlayın.
3. **GA4 / Microsoft Clarity (isteğe bağlı):** Gerçek ölçüm kimlikleri oluşturulduğunda KVKK / çerez politikasıyla uyumlu olarak ekleyin (şu an `null`).
4. **Cloudflare / Edge (opsiyonel P1):** `http://onurozbay.com.tr/` 2-hop zincirini 1-hop `301`’e indirmek için DNS proxy kuralı tanımlayın.
5. **Paylaşılan Proje Senkronu:** `firestore.rules` dosyasını `D:\web_siteleri\onovaakademi\firestore.rules` içine kopyalayın.
6. **Natro DNS & SafirMail:** DKIM TXT kayıtlarını ekleyin; Dashboard → SafirMail → Hesaplar & İmzalar altından posta kutusu parolalarını kaydedin.
7. **Firebase Auth:** Authorized domains (`onurozbay1.web.app`, `onurozbay1.firebaseapp.com`, `www.onurozbay.com.tr`, `onurozbay.com.tr`, `localhost`) ve Google sağlayıcısını teyit edin.
