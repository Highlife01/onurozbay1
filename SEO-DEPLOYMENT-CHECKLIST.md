# SEO-DEPLOYMENT-CHECKLIST — Yayın Durumu ve Konsol Kontrol Listesi

> **Güncel Durum (2026-12-27):** `origin/main` ile birleştirme (`159f8f0`), `git push origin main`, `firebase deploy --only hosting,firestore:rules,firestore:indexes --project onova-9bf07` ve **55/55 canlı HTTP/başlık doğrulaması TAMAMLANDI.**

## 1. Tamamlanan Yayın & Birleştirme Adımları
- [x] `origin/main` (`04474b5`, `d298b69`, `db3550d`) + yerel `044606a` + `3a9a9c9` (`dashboard v19` + SEO paketi) kayıpsız birleştirildi (`159f8f0`).
- [x] `CONFLICT_MARKERS=0`, `WP_LEAKS=0`, 7/7 JS `node --check` temiz, `npm run seo:audit:strict` → **0 hata / 0 uyarı** (35 HTML, 93 görsel, 32 JSON-LD, 958 dahili bağlantı, 32 sitemap URL / 42 görsel).
- [x] `git push origin main` (`db3550d..159f8f0`).
- [x] `firebase deploy --only hosting,firestore:rules,firestore:indexes --project onova-9bf07` (67 dosya, 5 finalized sürüm saklandı; silinen en eski: `0cf5d6e3f868609b`).
- [x] Canlı `50/50` beklenen `200 OK` (`/`, `/biyografi`, `/yayinlar`, `/yayinlar/balans`, `/entity.jsonld` 5 düğüm, `/feed.xml`, `/manifest.webmanifest`, 4 PDF, `onova-akademi-logo.png`, `site.css?v=8`, `site.js?v=5`, `cms-sync.js?v=5`, `/yazi` `noindex, follow`, `/dashboard` `dashboard.js?v=19` + `noindex, nofollow`).
- [x] Canlı `5/5` beklenen `404` (`/seo.config.json`, `/SEO-AUDIT.md`, `/package.json`, `/firestore.indexes.json`, `/olmayan-bir-sayfa-test`).
- [ ] Kısmi tarayıcı QA: Canlı `/` ekran görüntüsü (`1280×800`) temiz alındı; webview host kapandığı için `/biyografi`, `/yayinlar` ve `/dashboard` canlı görsel kontrolü tarayıcı yeniden bağlanınca tekrarlanabilir (HTML marker’ları HTTP üzerinden doğrulandı).

## 3. Kullanıcı Erişimi Gerektiren Dış Konsol İşlemleri
1. **Google Search Console:** `https://www.onurozbay.com.tr/` (veya Domain property) doğrulayın ve `https://www.onurozbay.com.tr/sitemap.xml` gönderin.
2. **Bing Webmaster Tools & IndexNow:** Doğrulama ekleyin; istenirse `seo.config.json` içine gerçek IndexNow anahtarı tanımlayın.
3. **GA4 / Microsoft Clarity (isteğe bağlı):** Gerçek ölçüm kimlikleri oluşturulduğunda KVKK / çerez politikasıyla uyumlu olarak ekleyin (şu an `null`).
4. **Cloudflare / Edge (opsiyonel P1):** `http://onurozbay.com.tr/` 2-hop zincirini 1-hop `301`’e indirmek için DNS proxy kuralı tanımlayın.
5. **Paylaşılan Proje Senkronu:** `firestore.rules` dosyasını `D:\web_siteleri\onovaakademi\firestore.rules` içine kopyalayın.
6. **Natro DNS & SafirMail:** DKIM TXT kayıtlarını ekleyin; Dashboard → SafirMail → Hesaplar & İmzalar altından posta kutusu parolalarını kaydedin.
7. **Firebase Auth:** Authorized domains (`onurozbay1.web.app`, `onurozbay1.firebaseapp.com`, `www.onurozbay.com.tr`, `onurozbay.com.tr`, `localhost`) ve Google sağlayıcısını teyit edin.
