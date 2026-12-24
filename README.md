# Doç. Dr. Onur Özbay

Kişisel / kurumsal web sitesi ve SafirMail destekli yönetim paneli.

## Canlı Adresler

- Kanonik Alan Adı: https://www.onurozbay.com.tr
- Kurumsal İletişim E-postası: `info@onurozbay.com.tr`
- Firebase Hosting: https://onurozbay1.web.app
- Yönetim Paneli: https://onurozbay1.web.app/dashboard
- Firebase Projesi: `onova-9bf07`

## Yönetim Paneli Hesapları

- `info@onurozbay.com.tr` (`onurozbayRole: admin`, `onovaAkademiRole: admin`)
- `info@onovaakademi.com.tr` (`onurozbayRole: admin`, `onovaAkademiRole: admin`)
- `dronurozbay@gmail.com` (Süper Admin)
- `cebrailkara@gmail.com` (Süper Admin)

> **Not:** `onova-9bf07` Firebase Authentication konsolunda **Email/Password** giriş sağlayıcısının açık olması gerekir (`Authentication → Sign-in method → Email/Password`).

## SafirMail Özellikleri

`dashboard/mail-center.js` modülü tüm SafirMail çalışma alanı özelliklerini içerir:
- Çoklu hesap (`info@onurozbay.com.tr`, `info@onovaakademi.com.tr` + özel IMAP/SMTP hesap ekleme)
- Klasörler, Sabitlenenler, Ertelenenler ve özel klasör oluşturma
- Renkli etiketler, gelişmiş arama ve filtreler, toplu işlemler
- Zengin HTML editör, şablon değişkenleri (`{{isim}}`, `{{hizmet}}`, `{{tarih}}`), sürükle-bırak ekler
- Gönderimi Geri Al (Undo Send), Taslaklar ve Zamanlanmış E-postalar
- Kişiler / Adres Defteri (grup filtreleri, CSV içe/dışa aktarma)
- Otomasyon kuralları, Spam Kalkanı (engelli adres/domain), Otomatik Yönlendirme
- Kota & Arşiv yöneticisi, Okundu bilgisi takibi ve Cevapsız Teklifler / Takip
- SafirMail AI yerel analiz, hızlı yanıt önerileri ve günlük yönetici raporu
- Otomasyon, Telegram & MCP güvenlik özeti
- Komut paleti (`Ctrl+K`), klavye kısayolları ve Açık / Koyu tema desteği

### Canlı IMAP/SMTP Aktivasyonu İçin Gerekenler

1. `onova-9bf07` projesini **Blaze** planına yükseltin (Cloud Functions & Secret Manager için zorunludur).
2. Secret tanımlayın ve `functions-mail/` kod tabanını dağıtın:
   ```bash
   firebase functions:secrets:set ONUROZBAY_MAIL_MASTER_KEY --project onova-9bf07
   firebase deploy --only functions:onurozbayMail --project onova-9bf07
   ```
3. `onurozbay.com.tr` ve `onovaakademi.com.tr` alan adları için DNS/MX kayıtlarının aktif olduğundan emin olun.
4. Güvenlik nedeniyle posta kutusu parolaları istemci kodunda veya Git deposunda asla tutulmaz; yalnızca Secret Manager + AES-256-GCM şifreli `mailVault` koleksiyonunda saklanır.

## Deploy & Son 5 Sürüm Kuralı

```bash
firebase deploy --only hosting,firestore:rules --project onova-9bf07
```

`firebase.json` `postdeploy` kancası `scripts/cleanup-hosting-versions.mjs` ile yalnızca son 5 Hosting sürümünü tutar.
