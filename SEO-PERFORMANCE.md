# SEO-PERFORMANCE — Core Web Vitals, Boyut ve Önbellek Raporu

> Gerçek kullanıcı CrUX ve Lighthouse/PageSpeed API erişimi bağlı olmadığından tahmini Lighthouse puanı veya LCP/INP rakamı **uydurulmamıştır**. Tüm değerler doğrudan `curl` ve dosya ölçümlerinden alınmıştır.

## Canlı TTFB Ölçümleri (2026-12-27, Tekil `curl` Örneği)
| URL | HTTP | TTFB (ms) | Hedef (`<=800 ms`) |
|---|---:|---:|---|
| `https://www.onurozbay.com.tr/` | 200 | 373 ms | Uygun |
| `https://www.onurozbay.com.tr/dashboard` | 200 | 312 ms | Uygun |
| `https://www.onurozbay.com.tr/robots.txt` | 200 | 329 ms | Uygun |
| `https://www.onurozbay.com.tr/sitemap.xml` | 200 | 455 ms | Uygun |
| `https://www.onurozbay.com.tr/llms.txt` | 200 | 409 ms | Uygun |
| `https://www.onurozbay.com.tr/llms-full.txt` | 200 | 412 ms | Uygun |
| `https://onurozbay1.firebaseapp.com/` | 200 | 764 ms | Sınırda (yönlendirme dışı) |

## Dashboard v19 Kod Bölme ve Paket Boyutu (Ölçülen)
| Dosya | Ham | Gzip | Brotli | Yükleme Davranışı |
|---|---:|---:|---:|---|
| `dashboard/index.html` | 37.1 KB | 9.3 KB | 7.9 KB | İlk açılış (`modulepreload` aktif) |
| `dashboard/dashboard.js?v=19` | 168.4 KB | 37.2 KB | 30.8 KB | İlk açılış |
| `dashboard/mail-center.js?v=12` | 181.5 KB | 42.4 KB | 34.3 KB | **Talep üzerine (Lazy-load)** |

- **Önceki:** `dashboard.js` + `mail-center.js` + `firebase-functions.js` birlikte açılıyordu (~`79.6 KB` gzip / `~332 KB` ham JS).
- **Sonraki:** İlk açılışta **`37.2 KB` gzip** (`mail-center.js` ve `firebase-functions.js` hiç istenmiyor — yerel tarayıcı testinde 11/11 istek HTTP `200` olarak doğrulandı). **~%53 daha küçük ilk JS yükü.**

## Görsel ve PDF Varlık Boyutları (Canlıda Kullanılanlar)
| Dosya | Boyut | Optimizasyon Durumu |
|---|---:|---|
| `assets/img/onur-ozbay.jpg` | 45.9 KB | `width="756" height="756"`, `fetchpriority="high" decoding="async"` (`/` ve `/biyografi`) |
| `assets/img/onova-akademi-logo.png` | 27.5 KB | `width="168" height="40"`, `loading="lazy"` |
| `assets/img/kitap-*.jpg` (10 adet) | 132.2–198.3 KB | `width="900" height="1600"`, `loading="lazy"` — WebP dönüşümü önerilir (P3) |
| `assets/pdf/balans.pdf` | 1.27 MB | Eski WordPress’ten kurtarıldı; 7 gün CDN cache başlığı eklendi |
| `assets/pdf/afet-yonetim-rehberi.pdf` | 1.10 MB | Eski WordPress’ten kurtarıldı; 7 gün CDN cache başlığı eklendi |
| `assets/pdf/is-sagligi-ve-guvenligi-yonetim-plani.pdf` | 1.64 MB | Eski WordPress’ten kurtarıldı; 7 gün CDN cache başlığı eklendi |
| `assets/pdf/beklenen-marmara-depreminin-olumsuz-etkileri.pdf` | 381.3 KB | Eski WordPress’ten kurtarıldı; 7 gün CDN cache başlığı eklendi |
| Kullanılmayan eski PNG’ler (`books-alt.png` 2.4 MB vb.) | — | `firebase.json` `hosting.ignore` ile yayına çıkarılmıyor |

## Uygulanan Performans İyileştirmeleri
- `index.html` ve `biyografi.html` LCP görsellerine `fetchpriority="high" decoding="async"` eklendi.
- `firebase.json`: görseller ve PDF’ler `public, max-age=604800, stale-while-revalidate=86400`; CSS/JS `public, max-age=86400, stale-while-revalidate=3600`.
- `dashboard`: `content-visibility: auto`, `requestAnimationFrame` coalescing (`scheduleRender()`), 90 ms debounce + hedefli DOM güncellemeleri, `#mc-styles` tek sefer `<head>` enjeksiyonu, 5 dk `sessionStorage` CMS önbelleği.

## Kalan Performans Adımları (P2/P3)
1. Deploy sonrası PageSpeed Insights / Lighthouse (mobil & masaüstü) çalıştırıp gerçek LCP/INP/CLS/skor kaydını ekle.
2. Kitap kapakları için orijinal `.jpg` dosyalarını koruyarak `<picture>` + `.webp` varyantları üret (tahmini ~%35–55 byte tasarrufu; gerçek kazanç üretim sonrası ölçülmelidir).
3. Eski kullanılmayan `assets/img/*.png` dosyalarını (deploy dışı) arşivle veya repodan temizle.
