# SEO-REDIRECTS — Alan Adı, HTTPS ve Host Yönlendirme Analizi

## Canlı HTTP Ölçümleri (2026-12-27)

| Kaynak URL | Beklenen Sonuç | Gerçekleşen Yanıt | Hop Sayısı | Durum |
|---|---|---|---|---|
| `http://onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` (1 hop) | `301` → `https://onurozbay.com.tr/` → `301` → `https://www.onurozbay.com.tr/` | **2 hop** | Zincir mevcut (P1) |
| `https://onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | 1 hop | Uygun |
| `http://www.onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | 1 hop | Uygun |
| `https://www.onurozbay.com.tr/` | `200 OK` | `200 OK` (TTFB `373 ms`) | 0 | Uygun |
| `https://onurozbay1.web.app/` | `301` → `https://www.onurozbay.com.tr/` | `200 OK` (yalnızca JS `canonical-redirect.js`) | — | **Sunucu 301 yok (P1)** |
| `https://onurozbay1.firebaseapp.com/` | `301` → `https://www.onurozbay.com.tr/` | `200 OK` (yalnızca JS `canonical-redirect.js`) | — | **Sunucu 301 yok (P1)** |
| `https://onurozbay1.web.app/hizmetler?ref=123` | `301` → `https://www.onurozbay.com.tr/hizmetler?ref=123` | `200 OK` | — | **Sunucu 301 yok (P1)** |

## Firebase Hosting Mimarisi ve Sınırları
1. **Apex (`onurozbay.com.tr`) → `www.onurozbay.com.tr`:** Firebase Hosting özel alan adı yapılandırması HTTPS apex isteğini tek adımda `301` ile `www`’ye yönlendirir. Ancak `http://onurozbay.com.tr/` önce `https://onurozbay.com.tr/` (1. `301`), ardından `https://www.onurozbay.com.tr/` (2. `301`) zinciri üretir.
2. **Default Hosting host’ları (`onurozbay1.web.app`, `onurozbay1.firebaseapp.com`):** `firebase.json` `redirects` şeması host-koşullu kural desteklemez. Bu nedenle yalnızca Firebase Hosting kullanılarak bu iki adrese sunucu seviyesinde `301` eklenemez.
3. **Mevcut koruma:** Tüm 32 indekslenebilir sayfa `<link rel="canonical" href="https://www.onurozbay.com.tr/...">` içerir; [assets/js/canonical-redirect.js](assets/js/canonical-redirect.js) geçici istemci tarafı yönlendirmesi sağlar (arama motorları için kalıcı `301` yerine geçmez). `scripts/seo-audit.mjs` HTML içinde hiçbir `web.app` / `firebaseapp.com` / `wp-content` link sızıntısı olmadığını doğrular (`altHostLeaks: 0`).

## Tek Adım Sunucu/Edge 301 Çözüm Seçenekleri (Kullanıcı Erişimi Gerekir)
- **Seçenek A — Cloudflare (Önerilen, ücretsiz plan):** `onurozbay.com.tr` ve `www.onurozbay.com.tr` önüne Cloudflare Proxy alınırsa tek bir Redirect Rule ile `http://onurozbay.com.tr/*` doğrudan `https://www.onurozbay.com.tr/${path}` (`301`, query korunur) olarak **1 hop**’ta yönlenir.
- **Seçenek B — Google Cloud Load Balancer / Cloud Run / App Hosting:** `web.app` ve `firebaseapp.com` adresleri Google tarafından yönetildiğinden doğrudan kapatılamaz; ancak kanonik sinyal güçlendirilmiş ve dışarıya `web.app` bağlantısı verilmemektedir. Firebase Auth `onova-9bf07.firebaseapp.com` OAuth callback yolları **kesinlikle bozulmamalıdır** (`/__/auth/*`).
- **Yol / URL standardı:** `cleanUrls: true` aktif olduğundan `.html` uzantısız ve `/` sonda olmayan (anasayfa hariç) yapı korunur.
