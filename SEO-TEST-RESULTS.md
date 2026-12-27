# SEO-TEST-RESULTS — Doğrulama ve Test Çıktıları (2026-12-27)

## 1. Yerel Otomatik Kontroller
| Test / Komut | Beklenen | Gerçekleşen | Durum |
|---|---|---|---|
| `node scripts/generate-sitemap.mjs` | 32 kanonik URL, geçerli XML, gerçek `lastmod` | `Generated sitemap.xml with 32 URLs and 12 images.` (`2026-12-25`) | Geçti |
| `node scripts/seo-audit.mjs --strict` (önceki) | 0 hata | `0` hata, **`16` uyarı** (13 meta desc, `yazi.html`, 2 `robots.txt`) | Tespit edildi |
| `node scripts/seo-audit.mjs --strict` (sonraki) | `0` hata, `0` uyarı, `EXIT=0` | `htmlFiles: 35`, `indexable: 32`, `noindex: 3`, `images: 63`, `jsonLdBlocks: 32`, `danglingIds: 0`, `internalLinks: 922`, `broken: 0`, `wpLeaks: 0`, `altHostLeaks: 0`, `localhostLeaks: 0`, `errorCount: 0`, `warningCount: 0` | **Geçti (`EXIT=0`)** |
| JSON yapılandırma doğrulaması | Geçerli JSON | `firebase.json`, `seo.config.json`, `package.json`, `entity.jsonld`, `manifest.webmanifest` → `ALL_JSON_OK` | **Geçti** |
| Dashboard ESM sözdizimi (önceki tur) | `EXIT=0` | `dashboard.js` (`v19`) ve `mail-center.js` (`v12`) `node --check` temiz | **Geçti** |
| Dashboard yerel tarayıcı QA (`127.0.0.1:4177/dashboard`, önceki tur) | `modulepreload`, lazy `mail-center.js`, `0` hata | `dashboard.js?v=19` HTTP `200`, `mail-center.js` & `firebase-functions.js` ilk açılışta istenmedi, `1280×800` & `390×844` taşma yok, `0` konsol hatası | **Geçti** |

## 2. Canlı HTTP Ölçüm Sonuçları (Deploy Öncesi Baseline)
| Test URL | Beklenen | Gerçekleşen HTTP / Yönlendirme | TTFB | Durum |
|---|---|---|---:|---|
| `http://onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` (1 hop) | `301` → `https://onurozbay.com.tr/` → `301` → `https://www.onurozbay.com.tr/` (2 hop) | 259 ms | Zincir (P1) |
| `https://onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | 333 ms | Uygun |
| `http://www.onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | `301` → `https://www.onurozbay.com.tr/` | 322 ms | Uygun |
| `https://www.onurozbay.com.tr/` | `200 OK` | `200 OK` (`text/html; charset=utf-8`, `max-age=3600`) | 373 ms | Uygun |
| `https://onurozbay1.web.app/` | `301` → `www` | `200 OK` (yalnızca JS yönlendirmesi) | 374 ms | Sunucu 301 yok (P1) |
| `https://onurozbay1.firebaseapp.com/` | `301` → `www` | `200 OK` (yalnızca JS yönlendirmesi) | 764 ms | Sunucu 301 yok (P1) |
| `https://onurozbay1.web.app/hizmetler?ref=123` | `301` → `www/hizmetler?ref=123` | `200 OK` | 328 ms | Sunucu 301 yok (P1) |
| `https://www.onurozbay.com.tr/robots.txt` | `200 OK` | `200 OK` (`text/plain; charset=utf-8`, `no-cache`) | 329 ms | Uygun |
| `https://www.onurozbay.com.tr/sitemap.xml` | `200 OK` | `200 OK` (`application/xml; charset=utf-8`) | 455 ms | Uygun |
| `https://www.onurozbay.com.tr/llms.txt` | `200 OK` | `200 OK` (`text/plain; charset=utf-8`) | 409 ms | Uygun |
| `https://www.onurozbay.com.tr/llms-full.txt` | `200 OK` | `200 OK` (`text/plain; charset=utf-8`) | 412 ms | Uygun |
| `https://www.onurozbay.com.tr/entity.jsonld` | `200 OK` | **`404 Not Found`** | 478 ms | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/feed.xml` | `200 OK` | **`404 Not Found`** | 432 ms | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/manifest.webmanifest` | `200 OK` | **`404 Not Found`** | 373 ms | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/assets/pdf/balans.pdf` | `200 OK` | **`404 Not Found`** | — | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/assets/pdf/afet-yonetim-rehberi.pdf` | `200 OK` | **`404 Not Found`** | — | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/assets/img/onova-akademi-logo.png` | `200 OK` | **`404 Not Found`** | — | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/.well-known/security.txt` | `200 OK` | **`404 Not Found`** | — | Deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/dashboard` | `200`, `noindex, nofollow` | `200`, `X-Robots-Tag: noindex, nofollow`, `no-cache` (ancak `dashboard.js?v=7`) | 312 ms | Merge + deploy bekliyor (P0) |
| `https://www.onurozbay.com.tr/olmayan-bir-sayfa-test` | `404 Not Found` | `404 Not Found` (gerçek HTTP 404, soft-404 yok) | 436 ms | Uygun |

## 4. Birleştirme ve Deploy Sonrası Canlı Doğrulama (`159f8f0`, 2026-12-27)
| Test | Beklenen | Gerçekleşen | Durum |
|---|---|---|---|
| `npm run seo:audit:strict` (birleştirme sonrası) | `0` hata, `0` uyarı | `35` HTML, `93` görsel, `32` JSON-LD, `958` dahili bağlantı, `32` sitemap URL / `42` görsel, **`0` hata / `0` uyarı** | **Geçti** |
| `node --check` (7 JS dosyası) | `EXIT=0` | `site.js`, `cms-sync.js`, `canonical-redirect.js`, `oz-auth.js`, `dashboard.js`, `mail-center.js`, `functions-mail/index.js` → `EXIT=0` | **Geçti** |
| Canlı HTTP taraması (`50` × `200` + `5` × `404`) | `badCount: 0` | `55/55` geçti (`badCount: 0`) | **Geçti** |
| `https://www.onurozbay.com.tr/` | `200`, CSP/PP/HSTS, 7 hizmet, ONOVA + Safir | `200`, `csp/pp/hsts: true`, `serviceRows: 7`, `onovaImg: true`, `safir: true`, `fetchPrio: true` | **Geçti** |
| `https://www.onurozbay.com.tr/yayinlar` & `/yayinlar/balans` | `200`, yerel PDF, `wpLeak: false` | `200`, `localPdf: true`, `wpLeak: false`, `onovaImg: true`, `safir: true` | **Geçti** |
| `https://www.onurozbay.com.tr/entity.jsonld` | `200`, `application/ld+json`, 5 düğüm | `200`, `application/ld+json; charset=utf-8`, `nodes: 5` | **Geçti** |
| `https://www.onurozbay.com.tr/feed.xml` | `200`, `application/rss+xml` | `200`, `application/rss+xml; charset=utf-8` | **Geçti** |
| `https://www.onurozbay.com.tr/manifest.webmanifest` | `200`, `application/manifest+json` | `200`, `application/manifest+json; charset=utf-8` | **Geçti** |
| `https://www.onurozbay.com.tr/assets/pdf/balans.pdf` | `200`, 7 gün cache | `200`, `public, max-age=604800, stale-while-revalidate=86400` | **Geçti** |
| `https://www.onurozbay.com.tr/llms-full.txt` | `200`, `wpLeak: false` | `200`, `30.629` kr, `wpLeak: false` | **Geçti** |
| `https://www.onurozbay.com.tr/yazi` | `200`, `X-Robots-Tag: noindex, follow` | `200`, `noindex, follow`, meta `noindex, follow` | **Geçti** |
| `https://www.onurozbay.com.tr/dashboard` | `200`, `noindex, nofollow`, `v=19`, `modulepreload` | `200`, `noindex, nofollow`, `no-cache`, `dashboard.js?v=19`, `modulepreload: true` | **Geçti** |
| `/seo.config.json`, `/SEO-AUDIT.md`, `/package.json`, `/firestore.indexes.json`, `/olmayan-bir-sayfa-test` | `404` | **5/5 `404 Not Found`** | **Geçti** |
| Canlı tarayıcı QA (`/`) | Görsel temiz, `0` konsol hatası | `/` (`1280×800`) temiz açıldı, `0` konsol hatası; webview host kapandığı için `/biyografi`, `/yayinlar`, `/dashboard` tarayıcı adımları yarıda kaldı | **Kısmi** |

## 3. Çalıştırılamayan / Erişim Gerektiren Testler
- **Lighthouse / PageSpeed Insights API / CrUX:** Yerel sandbox’ta Lighthouse CLI / API anahtarı yok; Google PageSpeed Insights ile gerçek mobil/masaüstü LCP, INP, CLS ölçülmelidir.
- **Google Rich Results Test & Schema.org Validator:** Canlı URL’ler üzerinde harici doğrulama yapılmalıdır.
