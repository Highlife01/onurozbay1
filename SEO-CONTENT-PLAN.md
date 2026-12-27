# SEO-CONTENT-PLAN — 90 Günlük İçerik ve Topical Authority Takvimi

> Tüm içerikler Doç. Dr. Onur Özbay’ın gerçek uzmanlık alanlarına, TBDY 2018 / 6331 sayılı Kanun / ISO 22301 gibi doğrulanabilir standartlara dayanmalı; uydurma istatistik veya sahte müşteri vakası içermemelidir. Yeni yazılar `Dashboard → Yazılar / Blog` üzerinden yayınlanabilir veya yüksek arama değeri için doğrudan statik HTML olarak üretilip `npm run seo:sitemap` çalıştırılabilir.

## Ay 1 (Gün 1–30): Bina Performansı ve Deprem Güvenliği Kümesi
| Hafta | Başlık / Konu | Format & Hedef | İç Bağlantı Hedefi |
|---|---|---|---|
| 1 | Bina Performans Analizi ile Riskli Yapı Tespiti Arasındaki Fark Nedir? | Karşılaştırma tablosu + 50 kelimelik kısa cevap (AEO) | `/hizmetler/bina-performans-analizi`, `/yazilar/performans-analizi-riskli-cikarsa-ne-olur` |
| 2 | Karot Testi Binaya Zarar Verir mi? Numune Alma ve Onarım Süreci | Adım adım rehber + SSS | `/yazilar/bina-performans-analizi-kac-gun-surer`, `/hizmetler/bina-performans-analizi` |
| 3 | Mevcut Statik Projesi Olmayan Binalarda Performans Analizi Nasıl Yapılır? | Rölöve / tarama / test akış şeması | `/hizmetler/bina-performans-analizi` |
| 4 | Güçlendirme mi Yeniden Yapım mı? Karar Kriterleri Kontrol Listesi | Teknik karar matrisi | `/yayinlar/afet-yonetim-rehberi`, `/iletisim` |

## Ay 2 (Gün 31–60): Kurumsal Afet Yönetimi, ISO 22301 ve İSG Kümesi
| Hafta | Başlık / Konu | Format & Hedef | İç Bağlantı Hedefi |
|---|---|---|---|
| 5 | 6331 Sayılı Kanun Kapsamında Acil Durum Eylem Planı Hazırlama Rehberi | Mevzuat kontrol listesi + PDF bağlantısı | `/hizmetler/afet-yonetim-sistemi`, `/assets/pdf/is-sagligi-ve-guvenligi-yonetim-plani.pdf` |
| 6 | Sanayi Tesislerinde İş Kazası Kök Neden Analizi Yöntemleri (5 Neden, Balık Kılçığı) | Metot karşılaştırması | `/hizmetler/is-kazasi-kok-neden-analizi` |
| 7 | 3. Göz Denetimi Nedir? İç Denetimden Farkları ve Denetim Çıktıları | Karşılaştırma tablosu | `/hizmetler/3-goz-denetimleri` |
| 8 | Patlamadan Korunma Dokümanı (PKD) Hangi İşletmelerde Zorunludur? | AEO soru-cevap + sektör listesi | `/hizmetler/patlamadan-korunma-dokumani` |

## Ay 3 (Gün 61–90): Kriz Liderliği, Okullar ve Kurumsal Dayanıklılık
| Hafta | Başlık / Konu | Format & Hedef | İç Bağlantı Hedefi |
|---|---|---|---|
| 9 | 60 Dakikalık Masa Başı Kriz Simülasyonu Nasıl Planlanır? | Uygulama rehberi | `/yayinlar/60-dakikalik-kriz-simulasyonu`, `/egitimler` |
| 10 | Eğitim Kurumları ve Okullar İçin Afet Risk Değerlendirmesi Kontrol Listesi | İndirilebilir kontrol listesi | `/yayinlar/egitim-kurumlari-icin-risk-analizi`, `/egitimler` |
| 11 | Afet Sonrası İlk 72 Saat: Kurumların İletişim ve Toplanma Planı | Zaman çizelgesi (0–2 / 2–24 / 24–72 sa) | `/yayinlar/afet-sonrasi-ilk-72-saat`, `/hizmetler/kurumsal-dayaniklilik` |
| 12 | Yönetim Kurulları İçin Yıllık Kurumsal Dayanıklılık Öz Değerlendirmesi | Yönetici özeti + CTA | `/hizmetler/kurumsal-dayaniklilik`, `/iletisim` |

## Kalite ve Yayın Kuralları
- Her yazıda tek H1, 140–155 karakter meta description, 40–60 kelimelik doğrudan giriş cevabı, gerçek tarih (`datePublished` / `dateModified`), `Article` + `BreadcrumbList` şeması ve en az 2 ilgili hizmet/yazı iç bağlantısı yer alır.
- Yayın sonrası `npm run seo:sitemap` ve `npm run seo:audit:strict` çalıştırılır.
