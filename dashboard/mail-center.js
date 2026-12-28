import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";
import {
  collection, doc, getDocs, getDoc, addDoc, setDoc, deleteDoc, serverTimestamp, query, where
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const WEBMAIL_URL = "https://mail.kurumsaleposta.com";
const TENANT_ID = "onurozbay";
const SITE_URL = "https://www.onurozbay.com.tr";
const MAX_ATTACH_BYTES = 12 * 1024 * 1024;
const MAX_ATTACH_COUNT = 10;
const AUTO_POLL_MS = 0; // Hourly backend scanner updates summary; manual Refresh fetches immediately.
const LOCAL_CACHE_KEY = "oz_safirmail_state_v2";

const DEFAULT_ACCOUNTS = [
  {
    id: "onurozbay",
    email: "info@onurozbay.com.tr",
    displayName: "Doç. Dr. Onur Özbay",
    department: "Ana İletişim & Danışmanlık",
    color: "#1D4ED8",
    imapHost: "mail.kurumsaleposta.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "mail.kurumsaleposta.com",
    smtpPort: 465,
    smtpSecure: true,
    quotaLimitMb: 1024,
    enabled: true,
    isDefault: true,
    hasCredentials: false,
    credentialSource: "Henüz bağlanmadı (Cloud Functions gerekli)",
    allowedRoles: ["super_admin", "admin"],
    signatureEnabled: true,
    signatureText: "Doç. Dr. Onur Özbay\nAfet Yönetimi, Risk Analizi & Bina Performansı\nAkademisyen · Jeoloji Mühendisi · A Sınıfı İSG Uzmanı\nBCU Bölüm Başkanı · ADAFED Başkanı · ONOVA Kurucusu\nT: 0532 514 70 63 | WhatsApp: https://wa.me/905325147063\nE: info@onurozbay.com.tr\nW: https://www.onurozbay.com.tr · https://www.onovaakademi.com.tr\nAdana: Turgut Özal Blv. 102/3, 01170 Çukurova\nİstanbul: Global Plaza No:69/1-2-3, Ümraniye",
    signatureReplyText: "Doç. Dr. Onur Özbay · Afet Yönetimi & Bina Performansı\n0532 514 70 63 | info@onurozbay.com.tr | https://www.onurozbay.com.tr",
    signatureHtml: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"580\" bgcolor=\"#FFFFFF\" style=\"max-width:580px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;border:1px solid #CBD5E1;border-radius:12px;\"><tr><td colspan=\"3\" style=\"padding:0;font-size:0;line-height:0;\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;\"><tr><td width=\"42%\" height=\"4\" bgcolor=\"#0B2239\" style=\"height:4px;background-color:#0B2239;font-size:0;line-height:0;border-top-left-radius:11px;\">&nbsp;</td><td width=\"34%\" height=\"4\" bgcolor=\"#1E40AF\" style=\"height:4px;background-color:#1E40AF;font-size:0;line-height:0;\">&nbsp;</td><td width=\"24%\" height=\"4\" bgcolor=\"#0F766E\" style=\"height:4px;background-color:#0F766E;font-size:0;line-height:0;border-top-right-radius:11px;\">&nbsp;</td></tr></table></td></tr><tr><td valign=\"top\" width=\"114\" style=\"width:114px;padding:18px 10px 14px 18px;\"><a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:none;display:block;\"><img src=\"https://www.onurozbay.com.tr/assets/img/onur-ozbay-avatar.jpg\" alt=\"Doç. Dr. Onur Özbay\" width=\"94\" height=\"94\" style=\"display:block;width:94px;height:94px;border-radius:14px;border:2px solid #E2E8F0;outline:none;text-decoration:none;\"></a></td><td width=\"2\" bgcolor=\"#1E40AF\" style=\"width:2px;background-color:#1E40AF;font-size:0;line-height:0;padding:0;\">&nbsp;</td><td valign=\"top\" style=\"padding:16px 18px 14px 16px;\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;\"><tr><td valign=\"top\"><div style=\"font-size:18px;font-weight:700;color:#0B2239;line-height:1.2;letter-spacing:-0.01em;\">Doç. Dr. Onur Özbay</div><div style=\"font-size:12px;font-weight:700;color:#1E40AF;line-height:1.35;margin-top:3px;\">Afet Yönetimi, Risk Analizi &amp; Bina Performansı</div><div style=\"font-size:11px;color:#334155;line-height:1.4;margin-top:3px;\">Akademisyen &middot; Jeoloji Mühendisi &middot; A Sınıfı İSG Uzmanı</div><div style=\"font-size:10.5px;color:#0F766E;font-weight:600;line-height:1.4;margin-top:2px;\">BCU Bölüm Başkanı &middot; ADAFED Başkanı &middot; ONOVA Kurucusu</div></td><td valign=\"top\" align=\"right\" width=\"96\" style=\"width:96px;padding-left:8px;\"><a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:none;display:inline-block;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:6px;padding:4px 6px;\"><img src=\"https://www.onurozbay.com.tr/assets/img/onova-akademi-logo.png\" alt=\"ONOVA Akademi\" width=\"84\" height=\"20\" style=\"display:block;width:84px;height:20px;border:0;outline:none;text-decoration:none;\"></a></td></tr></table><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;margin-top:10px;border-top:1px solid #E2E8F0;\"><tr><td style=\"padding:8px 0 0 0;font-size:11.5px;line-height:1.68;color:#1E293B;\"><strong style=\"color:#0B2239;\">T:</strong>&nbsp;<a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">|</span>&nbsp;&nbsp;<a href=\"https://wa.me/905325147063\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:700;\">WhatsApp</a><br><strong style=\"color:#0B2239;\">E:</strong>&nbsp;<a href=\"mailto:info@onurozbay.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onurozbay.com.tr</a><br><strong style=\"color:#0B2239;\">W:</strong>&nbsp;<a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">www.onurozbay.com.tr</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">&middot;</span>&nbsp;&nbsp;<a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#334155;text-decoration:none;\">www.onovaakademi.com.tr</a><br><strong style=\"color:#0B2239;\">Adana:</strong>&nbsp;<span style=\"color:#334155;\">Turgut Özal Blv. 102/3, 01170 Çukurova</span><br><strong style=\"color:#0B2239;\">İstanbul:</strong>&nbsp;<span style=\"color:#334155;\">Global Plaza No:69/1-2-3, Ümraniye</span></td></tr></table><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-collapse:collapse;margin-top:11px;\"><tr><td bgcolor=\"#1E40AF\" style=\"background-color:#1E40AF;border-radius:6px;padding:6px 12px;\"><a href=\"https://www.onurozbay.com.tr/iletisim\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#FFFFFF;text-decoration:none;display:inline-block;\">Görüşme Planla &rarr;</a></td><td width=\"8\" style=\"width:8px;font-size:0;\">&nbsp;</td><td bgcolor=\"#F1F5F9\" style=\"background-color:#F1F5F9;border:1px solid #CBD5E1;border-radius:6px;padding:5px 12px;\"><a href=\"https://www.onurozbay.com.tr/yayinlar\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#0B2239;text-decoration:none;display:inline-block;\">Yayınlar &amp; PDF Kütüphanesi</a></td></tr></table></td></tr><tr><td colspan=\"3\" bgcolor=\"#F8FAFC\" style=\"background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:8px 18px;font-size:9.5px;line-height:1.45;color:#475569;border-bottom-left-radius:11px;border-bottom-right-radius:11px;\">Bu e-posta ve ekleri gizli olup yalnızca belirtilen alıcıya özeldir. Hatalı ulaştıysa lütfen göndereni bilgilendirip iletiyi siliniz. &middot; <a href=\"https://www.onurozbay.com.tr/kvkk\" target=\"_blank\" rel=\"noopener\" style=\"color:#1E40AF;text-decoration:none;\">KVKK Aydınlatma Metni</a></td></tr></table>",
    signatureReplyHtml: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"520\" bgcolor=\"#FFFFFF\" style=\"max-width:520px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;\"><tr><td width=\"3\" bgcolor=\"#1E40AF\" style=\"width:3px;background-color:#1E40AF;font-size:0;line-height:0;\">&nbsp;</td><td style=\"padding:2px 0 2px 12px;font-size:11.5px;line-height:1.5;color:#1E293B;\"><strong style=\"font-size:13px;color:#0B2239;\">Doç. Dr. Onur Özbay</strong> <span style=\"color:#475569;\">&middot; Afet Yönetimi &amp; Bina Performansı</span><br><a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a> &nbsp;|&nbsp; <a href=\"mailto:info@onurozbay.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onurozbay.com.tr</a> &nbsp;|&nbsp; <a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:600;\">www.onurozbay.com.tr</a></td></tr></table>",
    autoReplyEnabled: false,
    autoReplySubject: "Talebiniz Alındı — Doç. Dr. Onur Özbay",
    autoReplyBody: "Merhaba,\n\nE-postanız tarafımıza ulaşmıştır. En kısa sürede dönüş yapılacaktır.\n\nSaygılarımızla,\nDoç. Dr. Onur Özbay\nhttps://www.onurozbay.com.tr",
    defaultReplyTo: "info@onurozbay.com.tr",
    summary: { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0 },
  },
  {
    id: "info",
    email: "info@onovaakademi.com.tr",
    displayName: "ONOVA Akademi",
    department: "Eğitim & Kurumsal Akademi",
    color: "#0F766E",
    imapHost: "mail.kurumsaleposta.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "mail.kurumsaleposta.com",
    smtpPort: 465,
    smtpSecure: true,
    quotaLimitMb: 1024,
    enabled: true,
    isDefault: false,
    hasCredentials: false,
    credentialSource: "Henüz bağlanmadı (Cloud Functions gerekli)",
    allowedRoles: ["super_admin", "admin"],
    signatureEnabled: true,
    signatureText: "ONOVA Afet ve Risk Akademisi\nHer An Hazır, Her Durumda Güvende!\nKurumsal Eğitim, Tatbikat & Risk Danışmanlığı\nT: 0532 514 70 63 | WhatsApp: https://wa.me/905325147063\nE: info@onovaakademi.com.tr\nW: https://www.onovaakademi.com.tr · https://www.onurozbay.com.tr\nAdana: Turgut Özal Blv. 102/3, Çukurova\nİstanbul: Global Plaza No:69/1-2-3, Ümraniye",
    signatureReplyText: "ONOVA Afet ve Risk Akademisi · Her An Hazır, Her Durumda Güvende!\n0532 514 70 63 | info@onovaakademi.com.tr | https://www.onovaakademi.com.tr",
    signatureHtml: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"580\" bgcolor=\"#FFFFFF\" style=\"max-width:580px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;border:1px solid #CBD5E1;border-radius:12px;\"><tr><td colspan=\"3\" style=\"padding:0;font-size:0;line-height:0;\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;\"><tr><td width=\"40%\" height=\"4\" bgcolor=\"#0F172A\" style=\"height:4px;background-color:#0F172A;font-size:0;line-height:0;border-top-left-radius:11px;\">&nbsp;</td><td width=\"30%\" height=\"4\" bgcolor=\"#F59E0B\" style=\"height:4px;background-color:#F59E0B;font-size:0;line-height:0;\">&nbsp;</td><td width=\"30%\" height=\"4\" bgcolor=\"#0F766E\" style=\"height:4px;background-color:#0F766E;font-size:0;line-height:0;border-top-right-radius:11px;\">&nbsp;</td></tr></table></td></tr><tr><td valign=\"middle\" align=\"center\" width=\"184\" bgcolor=\"#FFFFFF\" style=\"width:184px;background-color:#FFFFFF;padding:18px 14px 14px 18px;\"><a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:none;display:inline-block;\"><img src=\"https://www.onurozbay.com.tr/assets/img/onova-akademi-logo.png\" alt=\"ONOVA Akademi\" width=\"152\" height=\"36\" style=\"display:block;width:152px;height:36px;border:0;outline:none;text-decoration:none;margin:0 auto;\"></a><div style=\"margin-top:10px;background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:999px;padding:4px 9px;font-size:9.5px;font-weight:700;color:#92400E;line-height:1.25;text-align:center;\">Her An Hazır,<br>Her Durumda Güvende!</div></td><td width=\"3\" bgcolor=\"#F59E0B\" style=\"width:3px;background-color:#F59E0B;font-size:0;line-height:0;padding:0;\">&nbsp;</td><td valign=\"top\" style=\"padding:16px 18px 14px 16px;\"><div style=\"font-size:17px;font-weight:700;color:#0F172A;line-height:1.2;letter-spacing:-0.01em;\">ONOVA Afet ve Risk Akademisi</div><div style=\"font-size:12px;font-weight:700;color:#0F766E;line-height:1.35;margin-top:3px;\">Kurumsal Eğitim, Tatbikat &amp; Risk Danışmanlığı</div><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;margin-top:10px;border-top:1px solid #E2E8F0;\"><tr><td style=\"padding:8px 0 0 0;font-size:11.5px;line-height:1.68;color:#1E293B;\"><strong style=\"color:#0F172A;\">T:</strong>&nbsp;<a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">|</span>&nbsp;&nbsp;<a href=\"https://wa.me/905325147063\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:700;\">WhatsApp Destek</a><br><strong style=\"color:#0F172A;\">E:</strong>&nbsp;<a href=\"mailto:info@onovaakademi.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onovaakademi.com.tr</a><br><strong style=\"color:#0F172A;\">W:</strong>&nbsp;<a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">www.onovaakademi.com.tr</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">&middot;</span>&nbsp;&nbsp;<a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#334155;text-decoration:none;\">www.onurozbay.com.tr</a><br><strong style=\"color:#0F172A;\">Adana:</strong>&nbsp;<span style=\"color:#334155;\">Turgut Özal Blv. 102/3, Çukurova</span><br><strong style=\"color:#0F172A;\">İstanbul:</strong>&nbsp;<span style=\"color:#334155;\">Global Plaza No:69/1-2-3, Ümraniye</span></td></tr></table><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-collapse:collapse;margin-top:11px;\"><tr><td bgcolor=\"#0F172A\" style=\"background-color:#0F172A;border-radius:6px;padding:6px 12px;\"><a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#FFFFFF;text-decoration:none;display:inline-block;\">Kurumsal Eğitim &amp; Teklif &rarr;</a></td><td width=\"8\" style=\"width:8px;font-size:0;\">&nbsp;</td><td bgcolor=\"#CCFBF1\" style=\"background-color:#CCFBF1;border:1px solid #0F766E;border-radius:6px;padding:5px 12px;\"><a href=\"https://wa.me/905325147063\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#115E59;text-decoration:none;display:inline-block;\">WhatsApp Hattı</a></td></tr></table></td></tr><tr><td colspan=\"3\" bgcolor=\"#F8FAFC\" style=\"background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:8px 18px;font-size:9.5px;line-height:1.45;color:#475569;border-bottom-left-radius:11px;border-bottom-right-radius:11px;\"><strong style=\"color:#0F172A;\">Uzmanlıklar:</strong> Afet Yönetim Sistemi &middot; Bina Performans Analizi (TBDY 2018) &middot; İSG &middot; Kriz Simülasyonu<br>Bu e-posta gizlidir ve yalnızca muhatabına gönderilmiştir. Hatalı ulaştıysa lütfen bildirip siliniz.</td></tr></table>",
    signatureReplyHtml: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"520\" bgcolor=\"#FFFFFF\" style=\"max-width:520px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;\"><tr><td width=\"3\" bgcolor=\"#F59E0B\" style=\"width:3px;background-color:#F59E0B;font-size:0;line-height:0;\">&nbsp;</td><td style=\"padding:2px 0 2px 12px;font-size:11.5px;line-height:1.5;color:#1E293B;\"><strong style=\"font-size:13px;color:#0F172A;\">ONOVA Afet ve Risk Akademisi</strong> <span style=\"color:#0F766E;font-weight:600;\">&middot; Her An Hazır, Her Durumda Güvende!</span><br><a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a> &nbsp;|&nbsp; <a href=\"mailto:info@onovaakademi.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onovaakademi.com.tr</a> &nbsp;|&nbsp; <a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:600;\">www.onovaakademi.com.tr</a></td></tr></table>",
    autoReplyEnabled: false,
    autoReplySubject: "Talebiniz Alındı — ONOVA Akademi",
    autoReplyBody: "Merhaba,\n\nONOVA Akademi'ye ulaştığınız için teşekkür ederiz. Ekibimiz en kısa sürede yanıt verecektir.\n\nİyi çalışmalar dileriz.",
    defaultReplyTo: "info@onovaakademi.com.tr",
    summary: { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0 },
  },
];

const FOLDER_LABELS = {
  inbox: "Gelen Kutusu",
  drafts: "Taslaklar",
  sent: "Gönderilmiş",
  junk: "Gereksiz (Spam)",
  spam: "Gereksiz (Spam)",
  archive: "Arşiv",
  trash: "Çöp Kutusu",
  pinned: "Sabitlenenler",
  snoozed: "Ertelenenler",
};

const DEFAULT_LABELS = [
  { id: "kayit", label: "Kayıt Talebi", color: "#2563EB" },
  { id: "kurumsal", label: "Kurumsal", color: "#0F766E" },
  { id: "teklif", label: "Teklif", color: "#4F46E5" },
  { id: "odeme", label: "Ödeme", color: "#0369A1" },
  { id: "fatura", label: "Fatura", color: "#7C3AED" },
  { id: "acil", label: "Acil", color: "#DC2626" },
  { id: "takip", label: "Takip", color: "#D97706" },
];

const BUILTIN_TEMPLATES = [
  {
    id: "builtin_bilgi",
    builtin: true,
    name: "Hizmet Bilgisi & İlk Dönüş",
    subject: "Doç. Dr. Onur Özbay — {{hizmet}} Talebiniz Hakkında",
    body: "Merhaba {{isim}},\n\n{{tarih}} tarihli talebiniz için teşekkür ederiz. Afet yönetimi, risk analizi, bina performans analizi veya kurumsal dayanıklılık kapsamında detaylı bilgi ve yol haritasını paylaşmak isteriz.\n\nUygun olduğunuz zaman dilimini iletirseniz ekibimiz size dönüş yapacaktır.\n\nİyi çalışmalar dileriz.",
  },
  {
    id: "builtin_kurumsal",
    builtin: true,
    name: "Kurumsal Hizmet Teklifi",
    subject: "ONOVA Akademi — Kurumsal Teklif Bilgilendirmesi",
    body: "Merhaba {{isim}},\n\nKurumsal hizmet talebiniz tarafımıza ulaşmıştır. Kurumunuzdaki yapı, saha veya ekip kapsamını ve planlanan takvimi paylaşırsanız size özel teklif dosyamızı hazırlayabiliriz.\n\nİyi çalışmalar dileriz.",
  },
  {
    id: "builtin_analiz",
    builtin: true,
    name: "Bina Performans Analizi Süreci",
    subject: "Doç. Dr. Onur Özbay — Bina Performans Analizi Hakkında",
    body: "Merhaba {{isim}},\n\nTBDY 2018 esaslarına göre bina performans analizi; yerinde inceleme, beton/donatı testleri, zemin değerlendirmesi ve bilgisayar modellemesi aşamalarıyla yürütülür.\n\nYapı yaşı, kat adedi ve yaklaşık m² bilgisini paylaşabilirseniz ön takvimi iletebiliriz.",
  },
  {
    id: "builtin_takip",
    builtin: true,
    name: "Teklif / Talep Takibi",
    subject: "Doç. Dr. Onur Özbay — Teklifimiz Hakkında Hatırlatma",
    body: "Merhaba {{isim}},\n\nDaha önce paylaştığımız bilgi/teklif dosyasıyla ilgili değerlendirme durumunuzu ve ek sorularınız olup olmadığını öğrenmek isteriz.\n\nDestek olmamızı istediğiniz bir konu varsa bu e-postayı yanıtlayabilirsiniz.",
  },
  {
    id: "builtin_toplanti",
    builtin: true,
    name: "Görüşme Daveti & İş Birliği",
    subject: "Doç. Dr. Onur Özbay — Görüşme Planlaması",
    body: "Merhaba {{isim}},\n\nMesajınız için teşekkür ederiz. Detayları görüşmek üzere kısa bir telefon veya çevrim içi toplantı planlayabiliriz.\n\nUygun olduğunuz gün ve saat aralığını paylaşmanızı rica ederiz.",
  },
];

const DEFAULT_AI_PROFILES = [
  {
    id: "onur-ozbay",
    name: "Doç. Dr. Onur Özbay",
    focus: "Bina performans analizi (TBDY 2018), afet yönetimi, risk analizi, 3. göz denetimi, kök neden analizi, PKD",
    rules: "Kesin fiyat veya yapısal dayanıklılık garantisi verilmez; saha incelemesi ve proje bilgisi istenir. Profesyonel, sade ve bilimsel ton kullanılır.",
    approvedCatalog: "Bina Performans Analizi, İş Kazası Kök Neden Analizi, Afet Yönetim Sistemi, 3. Göz Denetimleri, Kurumsal Dayanıklılık, Risk Analizi ve Kriz Yönetimi, Patlamadan Korunma Dokümanı",
    signature: "Saygılarımızla,\nDoç. Dr. Onur Özbay\ninfo@onurozbay.com.tr · 0532 514 70 63",
    boundAccountIds: ["onurozbay"],
  },
  {
    id: "onova-akademi",
    name: "ONOVA Afet ve Risk Akademisi",
    focus: "Kurumsal eğitim, tatbikat, kriz simülasyonu, afet farkındalık seminerleri ve kitap yayınları",
    rules: "Katılımcı sayısı, kurum sektörü ve tarih aralığı sorulur; onaylanmamış kesin ücret taahhüdü verilmez.",
    approvedCatalog: "Afet farkındalık eğitimleri, tatbikatlar, kriz simülasyonu, yangın/ilk yardım organizasyonu, kitap ve yayınlar",
    signature: "Saygılarımızla,\nONOVA Afet ve Risk Akademisi\ninfo@onovaakademi.com.tr · 0532 514 70 63",
    boundAccountIds: ["info"],
  },
];

const CONTACT_GROUPS = ["Müşteriler", "Kurumsal", "Akademi", "İş Ortakları", "Kamu", "Genel"];

const SIG_PRESETS = {
  onur: {
    text: "Doç. Dr. Onur Özbay\nAfet Yönetimi, Risk Analizi & Bina Performansı\nAkademisyen · Jeoloji Mühendisi · A Sınıfı İSG Uzmanı\nBCU Bölüm Başkanı · ADAFED Başkanı · ONOVA Kurucusu\nT: 0532 514 70 63 | WhatsApp: https://wa.me/905325147063\nE: info@onurozbay.com.tr\nW: https://www.onurozbay.com.tr · https://www.onovaakademi.com.tr\nAdana: Turgut Özal Blv. 102/3, 01170 Çukurova\nİstanbul: Global Plaza No:69/1-2-3, Ümraniye",
    html: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"580\" bgcolor=\"#FFFFFF\" style=\"max-width:580px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;border:1px solid #CBD5E1;border-radius:12px;\"><tr><td colspan=\"3\" style=\"padding:0;font-size:0;line-height:0;\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;\"><tr><td width=\"42%\" height=\"4\" bgcolor=\"#0B2239\" style=\"height:4px;background-color:#0B2239;font-size:0;line-height:0;border-top-left-radius:11px;\">&nbsp;</td><td width=\"34%\" height=\"4\" bgcolor=\"#1E40AF\" style=\"height:4px;background-color:#1E40AF;font-size:0;line-height:0;\">&nbsp;</td><td width=\"24%\" height=\"4\" bgcolor=\"#0F766E\" style=\"height:4px;background-color:#0F766E;font-size:0;line-height:0;border-top-right-radius:11px;\">&nbsp;</td></tr></table></td></tr><tr><td valign=\"top\" width=\"114\" style=\"width:114px;padding:18px 10px 14px 18px;\"><a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:none;display:block;\"><img src=\"https://www.onurozbay.com.tr/assets/img/onur-ozbay-avatar.jpg\" alt=\"Doç. Dr. Onur Özbay\" width=\"94\" height=\"94\" style=\"display:block;width:94px;height:94px;border-radius:14px;border:2px solid #E2E8F0;outline:none;text-decoration:none;\"></a></td><td width=\"2\" bgcolor=\"#1E40AF\" style=\"width:2px;background-color:#1E40AF;font-size:0;line-height:0;padding:0;\">&nbsp;</td><td valign=\"top\" style=\"padding:16px 18px 14px 16px;\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;\"><tr><td valign=\"top\"><div style=\"font-size:18px;font-weight:700;color:#0B2239;line-height:1.2;letter-spacing:-0.01em;\">Doç. Dr. Onur Özbay</div><div style=\"font-size:12px;font-weight:700;color:#1E40AF;line-height:1.35;margin-top:3px;\">Afet Yönetimi, Risk Analizi &amp; Bina Performansı</div><div style=\"font-size:11px;color:#334155;line-height:1.4;margin-top:3px;\">Akademisyen &middot; Jeoloji Mühendisi &middot; A Sınıfı İSG Uzmanı</div><div style=\"font-size:10.5px;color:#0F766E;font-weight:600;line-height:1.4;margin-top:2px;\">BCU Bölüm Başkanı &middot; ADAFED Başkanı &middot; ONOVA Kurucusu</div></td><td valign=\"top\" align=\"right\" width=\"96\" style=\"width:96px;padding-left:8px;\"><a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:none;display:inline-block;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:6px;padding:4px 6px;\"><img src=\"https://www.onurozbay.com.tr/assets/img/onova-akademi-logo.png\" alt=\"ONOVA Akademi\" width=\"84\" height=\"20\" style=\"display:block;width:84px;height:20px;border:0;outline:none;text-decoration:none;\"></a></td></tr></table><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;margin-top:10px;border-top:1px solid #E2E8F0;\"><tr><td style=\"padding:8px 0 0 0;font-size:11.5px;line-height:1.68;color:#1E293B;\"><strong style=\"color:#0B2239;\">T:</strong>&nbsp;<a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">|</span>&nbsp;&nbsp;<a href=\"https://wa.me/905325147063\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:700;\">WhatsApp</a><br><strong style=\"color:#0B2239;\">E:</strong>&nbsp;<a href=\"mailto:info@onurozbay.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onurozbay.com.tr</a><br><strong style=\"color:#0B2239;\">W:</strong>&nbsp;<a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">www.onurozbay.com.tr</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">&middot;</span>&nbsp;&nbsp;<a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#334155;text-decoration:none;\">www.onovaakademi.com.tr</a><br><strong style=\"color:#0B2239;\">Adana:</strong>&nbsp;<span style=\"color:#334155;\">Turgut Özal Blv. 102/3, 01170 Çukurova</span><br><strong style=\"color:#0B2239;\">İstanbul:</strong>&nbsp;<span style=\"color:#334155;\">Global Plaza No:69/1-2-3, Ümraniye</span></td></tr></table><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-collapse:collapse;margin-top:11px;\"><tr><td bgcolor=\"#1E40AF\" style=\"background-color:#1E40AF;border-radius:6px;padding:6px 12px;\"><a href=\"https://www.onurozbay.com.tr/iletisim\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#FFFFFF;text-decoration:none;display:inline-block;\">Görüşme Planla &rarr;</a></td><td width=\"8\" style=\"width:8px;font-size:0;\">&nbsp;</td><td bgcolor=\"#F1F5F9\" style=\"background-color:#F1F5F9;border:1px solid #CBD5E1;border-radius:6px;padding:5px 12px;\"><a href=\"https://www.onurozbay.com.tr/yayinlar\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#0B2239;text-decoration:none;display:inline-block;\">Yayınlar &amp; PDF Kütüphanesi</a></td></tr></table></td></tr><tr><td colspan=\"3\" bgcolor=\"#F8FAFC\" style=\"background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:8px 18px;font-size:9.5px;line-height:1.45;color:#475569;border-bottom-left-radius:11px;border-bottom-right-radius:11px;\">Bu e-posta ve ekleri gizli olup yalnızca belirtilen alıcıya özeldir. Hatalı ulaştıysa lütfen göndereni bilgilendirip iletiyi siliniz. &middot; <a href=\"https://www.onurozbay.com.tr/kvkk\" target=\"_blank\" rel=\"noopener\" style=\"color:#1E40AF;text-decoration:none;\">KVKK Aydınlatma Metni</a></td></tr></table>",
    replyText: "Doç. Dr. Onur Özbay · Afet Yönetimi & Bina Performansı\n0532 514 70 63 | info@onurozbay.com.tr | https://www.onurozbay.com.tr",
    replyHtml: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"520\" bgcolor=\"#FFFFFF\" style=\"max-width:520px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;\"><tr><td width=\"3\" bgcolor=\"#1E40AF\" style=\"width:3px;background-color:#1E40AF;font-size:0;line-height:0;\">&nbsp;</td><td style=\"padding:2px 0 2px 12px;font-size:11.5px;line-height:1.5;color:#1E293B;\"><strong style=\"font-size:13px;color:#0B2239;\">Doç. Dr. Onur Özbay</strong> <span style=\"color:#475569;\">&middot; Afet Yönetimi &amp; Bina Performansı</span><br><a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a> &nbsp;|&nbsp; <a href=\"mailto:info@onurozbay.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onurozbay.com.tr</a> &nbsp;|&nbsp; <a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:600;\">www.onurozbay.com.tr</a></td></tr></table>",
  },
  onova: {
    text: "ONOVA Afet ve Risk Akademisi\nHer An Hazır, Her Durumda Güvende!\nKurumsal Eğitim, Tatbikat & Risk Danışmanlığı\nT: 0532 514 70 63 | WhatsApp: https://wa.me/905325147063\nE: info@onovaakademi.com.tr\nW: https://www.onovaakademi.com.tr · https://www.onurozbay.com.tr\nAdana: Turgut Özal Blv. 102/3, Çukurova\nİstanbul: Global Plaza No:69/1-2-3, Ümraniye",
    html: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"580\" bgcolor=\"#FFFFFF\" style=\"max-width:580px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;border:1px solid #CBD5E1;border-radius:12px;\"><tr><td colspan=\"3\" style=\"padding:0;font-size:0;line-height:0;\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;\"><tr><td width=\"40%\" height=\"4\" bgcolor=\"#0F172A\" style=\"height:4px;background-color:#0F172A;font-size:0;line-height:0;border-top-left-radius:11px;\">&nbsp;</td><td width=\"30%\" height=\"4\" bgcolor=\"#F59E0B\" style=\"height:4px;background-color:#F59E0B;font-size:0;line-height:0;\">&nbsp;</td><td width=\"30%\" height=\"4\" bgcolor=\"#0F766E\" style=\"height:4px;background-color:#0F766E;font-size:0;line-height:0;border-top-right-radius:11px;\">&nbsp;</td></tr></table></td></tr><tr><td valign=\"middle\" align=\"center\" width=\"184\" bgcolor=\"#FFFFFF\" style=\"width:184px;background-color:#FFFFFF;padding:18px 14px 14px 18px;\"><a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:none;display:inline-block;\"><img src=\"https://www.onurozbay.com.tr/assets/img/onova-akademi-logo.png\" alt=\"ONOVA Akademi\" width=\"152\" height=\"36\" style=\"display:block;width:152px;height:36px;border:0;outline:none;text-decoration:none;margin:0 auto;\"></a><div style=\"margin-top:10px;background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:999px;padding:4px 9px;font-size:9.5px;font-weight:700;color:#92400E;line-height:1.25;text-align:center;\">Her An Hazır,<br>Her Durumda Güvende!</div></td><td width=\"3\" bgcolor=\"#F59E0B\" style=\"width:3px;background-color:#F59E0B;font-size:0;line-height:0;padding:0;\">&nbsp;</td><td valign=\"top\" style=\"padding:16px 18px 14px 16px;\"><div style=\"font-size:17px;font-weight:700;color:#0F172A;line-height:1.2;letter-spacing:-0.01em;\">ONOVA Afet ve Risk Akademisi</div><div style=\"font-size:12px;font-weight:700;color:#0F766E;line-height:1.35;margin-top:3px;\">Kurumsal Eğitim, Tatbikat &amp; Risk Danışmanlığı</div><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" style=\"border-collapse:collapse;margin-top:10px;border-top:1px solid #E2E8F0;\"><tr><td style=\"padding:8px 0 0 0;font-size:11.5px;line-height:1.68;color:#1E293B;\"><strong style=\"color:#0F172A;\">T:</strong>&nbsp;<a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">|</span>&nbsp;&nbsp;<a href=\"https://wa.me/905325147063\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:700;\">WhatsApp Destek</a><br><strong style=\"color:#0F172A;\">E:</strong>&nbsp;<a href=\"mailto:info@onovaakademi.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onovaakademi.com.tr</a><br><strong style=\"color:#0F172A;\">W:</strong>&nbsp;<a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">www.onovaakademi.com.tr</a>&nbsp;&nbsp;<span style=\"color:#94A3B8;\">&middot;</span>&nbsp;&nbsp;<a href=\"https://www.onurozbay.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#334155;text-decoration:none;\">www.onurozbay.com.tr</a><br><strong style=\"color:#0F172A;\">Adana:</strong>&nbsp;<span style=\"color:#334155;\">Turgut Özal Blv. 102/3, Çukurova</span><br><strong style=\"color:#0F172A;\">İstanbul:</strong>&nbsp;<span style=\"color:#334155;\">Global Plaza No:69/1-2-3, Ümraniye</span></td></tr></table><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-collapse:collapse;margin-top:11px;\"><tr><td bgcolor=\"#0F172A\" style=\"background-color:#0F172A;border-radius:6px;padding:6px 12px;\"><a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#FFFFFF;text-decoration:none;display:inline-block;\">Kurumsal Eğitim &amp; Teklif &rarr;</a></td><td width=\"8\" style=\"width:8px;font-size:0;\">&nbsp;</td><td bgcolor=\"#CCFBF1\" style=\"background-color:#CCFBF1;border:1px solid #0F766E;border-radius:6px;padding:5px 12px;\"><a href=\"https://wa.me/905325147063\" target=\"_blank\" rel=\"noopener\" style=\"font-size:11px;font-weight:700;color:#115E59;text-decoration:none;display:inline-block;\">WhatsApp Hattı</a></td></tr></table></td></tr><tr><td colspan=\"3\" bgcolor=\"#F8FAFC\" style=\"background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:8px 18px;font-size:9.5px;line-height:1.45;color:#475569;border-bottom-left-radius:11px;border-bottom-right-radius:11px;\"><strong style=\"color:#0F172A;\">Uzmanlıklar:</strong> Afet Yönetim Sistemi &middot; Bina Performans Analizi (TBDY 2018) &middot; İSG &middot; Kriz Simülasyonu<br>Bu e-posta gizlidir ve yalnızca muhatabına gönderilmiştir. Hatalı ulaştıysa lütfen bildirip siliniz.</td></tr></table>",
    replyText: "ONOVA Afet ve Risk Akademisi · Her An Hazır, Her Durumda Güvende!\n0532 514 70 63 | info@onovaakademi.com.tr | https://www.onovaakademi.com.tr",
    replyHtml: "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"520\" bgcolor=\"#FFFFFF\" style=\"max-width:520px;width:100%;border-collapse:collapse;background-color:#FFFFFF;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0F172A;\"><tr><td width=\"3\" bgcolor=\"#F59E0B\" style=\"width:3px;background-color:#F59E0B;font-size:0;line-height:0;\">&nbsp;</td><td style=\"padding:2px 0 2px 12px;font-size:11.5px;line-height:1.5;color:#1E293B;\"><strong style=\"font-size:13px;color:#0F172A;\">ONOVA Afet ve Risk Akademisi</strong> <span style=\"color:#0F766E;font-weight:600;\">&middot; Her An Hazır, Her Durumda Güvende!</span><br><a href=\"tel:+905325147063\" style=\"color:#0F172A;text-decoration:none;font-weight:600;\">0532 514 70 63</a> &nbsp;|&nbsp; <a href=\"mailto:info@onovaakademi.com.tr\" style=\"color:#1E40AF;text-decoration:none;font-weight:600;\">info@onovaakademi.com.tr</a> &nbsp;|&nbsp; <a href=\"https://www.onovaakademi.com.tr\" target=\"_blank\" rel=\"noopener\" style=\"color:#0F766E;text-decoration:none;font-weight:600;\">www.onovaakademi.com.tr</a></td></tr></table>",
  },
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtSize = (b) => {
  const n = Number(b || 0);
  if (n <= 0) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};
const fmtMailDate = (iso, full = false) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (full) return d.toLocaleString("tr-TR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
};
const fmtSender = (arr) => (!Array.isArray(arr) || !arr.length ? "(Bilinmiyor)" : arr[0].name || arr[0].address || "(Bilinmiyor)");
const fmtSenderEmail = (arr) => (!Array.isArray(arr) || !arr.length ? "" : String(arr[0].address || "").toLowerCase());
const fmtRecipients = (arr) => (!Array.isArray(arr) || !arr.length ? "(Alıcı yok)" : arr.map((a) => a.name || a.address).filter(Boolean).join(", "));
const fmtAddrLine = (arr) => (!Array.isArray(arr) || !arr.length ? "" : arr.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).filter(Boolean).join(", "));
const metaId = (accId, folder, uid) => `${accId}__${folder}__${uid}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 140);
const msgKeyOf = (m) => `${m.accountId}::${m.folder}::${m.uid}`;
const folderTitle = (f) => (f ? FOLDER_LABELS[String(f.role || "").toLowerCase()] || f.name || f.path : "Gelen Kutusu");
const uidGen = (prefix = "id") => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function applyTemplateVars(str, ctx = {}) {
  return String(str || "")
    .replace(/\{\{isim\}\}/gi, ctx.name || "Sayın İlgili")
    .replace(/\{\{hizmet\}\}/gi, ctx.service || "Bilgi Talebi")
    .replace(/\{\{tarih\}\}/gi, ctx.date || new Date().toLocaleDateString("tr-TR"));
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const idx = s.indexOf(",");
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    r.onerror = () => reject(new Error(`${file.name} okunamadı.`));
    r.readAsDataURL(file);
  });
}

function downloadBase64(filename, contentType, b64) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const blob = new Blob([arr], { type: contentType || "application/octet-stream" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename || "dosya";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function downloadText(filename, text, type = "text/plain;charset=utf-8") {
  const blob = new Blob([String(text || "")], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function isSafeInlineUrl(rawUrl, attrName, blockRemote = false) {
  const s = String(rawUrl || "").trim();
  if (!s) return false;
  if (s.startsWith("#")) return true;
  if (s.startsWith("/") && !s.startsWith("//")) return true;
  if (attrName === "src" && /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(s)) return true;
  if (blockRemote && (attrName === "src") && /^(?:https?:)?\/\//i.test(s)) return false;
  if (/^(?:https?:|mailto:|tel:|cid:)/i.test(s)) return true;
  return false;
}

function sanitizeRichHtml(rawHtml, { blockRemote = false } = {}) {
  let blockedCount = 0;
  const docParsed = new DOMParser().parseFromString(String(rawHtml || ""), "text/html");
  docParsed.querySelectorAll("script,iframe,frame,frameset,object,embed,form,input,button,textarea,select,option,link,meta,base,style,svg,math,template,noscript,applet").forEach((el) => el.remove());

  const walker = docParsed.createTreeWalker(docParsed.body, NodeFilter.SHOW_ELEMENT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  for (const el of nodes) {
    if (!el.parentNode) continue;
    const tag = el.tagName.toLowerCase();
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const val = attr.value || "";
      if (name.startsWith("on") || name === "srcdoc" || name === "formaction" || name === "action" || name === "xlink:href" || name === "background") {
        if (name === "background" && blockRemote && /^(?:https?:)?\/\//i.test(val.trim())) blockedCount += 1;
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "href" || name === "src" || name === "cite") {
        if (tag === "img" && name === "src" && blockRemote && /^(?:https?:)?\/\//i.test(val.trim())) {
          blockedCount += 1;
          const badge = docParsed.createElement("span");
          badge.setAttribute("style", "display:inline-block;padding:2px 8px;margin:2px 0;background:#F1F5F9;border:1px dashed #CBD5E1;border-radius:6px;font-size:11px;color:#475569;");
          badge.textContent = "[Görsel engellendi]";
          el.replaceWith(badge);
          break;
        }
        if (!isSafeInlineUrl(val, name, blockRemote)) {
          el.removeAttribute(attr.name);
        } else if (tag === "a" && name === "href" && /^https?:/i.test(val.trim())) {
          el.setAttribute("target", "_blank");
          el.setAttribute("rel", "noopener noreferrer");
        }
      }
      if (name === "style") {
        let css = val.replace(/expression\s*\(|javascript:|vbscript:|@import/gi, "");
        if (blockRemote) {
          css = css.replace(/url\s*\(\s*(['"]?)(?:https?:)?\/\/[^)]*\1\s*\)/gi, () => {
            blockedCount += 1;
            return "none";
          });
        }
        el.setAttribute("style", css);
      }
    }
  }
  return { html: docParsed.body.innerHTML, blockedCount };
}

function stripRemoteImages(html) {
  return sanitizeRichHtml(html, { blockRemote: true });
}

function renderShadowBody(hostEl, message, mode = "html", allowRemote = false, dark = false, fontScale = 100) {
  if (!hostEl) return { blockedCount: 0 };
  const shadow = hostEl.shadowRoot || hostEl.attachShadow({ mode: "open" });
  const px = Math.round((13.5 * Math.min(150, Math.max(85, Number(fontScale || 100)))) / 100 * 10) / 10;
  let blockedCount = 0;
  let content = "";
  if (mode === "text" || !message.html) {
    content = `<pre style="white-space:pre-wrap;font-family:inherit;margin:0;color:${dark ? "#E2E8F0" : "#1E293B"};font-size:${px}px;line-height:1.68;">${esc(message.text || "(İçerik metni bulunmuyor)")}</pre>`;
  } else {
    const sanitized = sanitizeRichHtml(message.html, { blockRemote: !allowRemote });
    content = sanitized.html;
    blockedCount = sanitized.blockedCount;
  }
  shadow.innerHTML = `<style>:host{display:block;width:100%;overflow-x:auto;}*{box-sizing:border-box;max-width:100%;}img{max-width:100%;height:auto;}table{max-width:100%;border-collapse:collapse;}a{color:${dark ? "#60A5FA" : "#1D4ED8"};}blockquote{border-left:3px solid #94A3B8;margin:8px 0;padding:4px 12px;color:${dark ? "#CBD5E1" : "#475569"};}</style><div style="font-family:Inter,system-ui,sans-serif;font-size:${px}px;line-height:1.68;color:${dark ? "#E2E8F0" : "#1E293B"};">${content}</div>`;
  return { blockedCount };
}

function localAnalyzeMessage(msg) {
  const hay = `${msg.subject || ""} ${msg.text || ""}`.toLocaleLowerCase("tr-TR");
  let category = "Genel";
  if (/teklif|fiyat|ücret|maliyet|bütçe|quotation|price/.test(hay)) category = "Fiyat Teklifi";
  else if (/fatura|ödeme|dekont|havale|eft|invoice|payment/.test(hay)) category = "Ödeme / Fatura";
  else if (/şikâyet|şikayet|sorun|hata|memnuniyetsiz|iptal|iade/.test(hay)) category = "Şikâyet / Acil";
  else if (/bina|deprem|performans|analiz|tbdy|güçlendirme|kolon/.test(hay)) category = "Bina Performans";
  else if (/eğitim|tatbikat|seminer|kurumsal|onova|sertifika/.test(hay)) category = "Eğitim / Akademi";
  else if (/sipariş|talep|randevu|görüşme|toplantı/.test(hay)) category = "Müşteri Talebi";
  const urgent = /acil|hemen|bugün|urgent|kritik|hemen dön/.test(hay) || category === "Şikâyet / Acil";
  const sentiment = /teşekkür|harika|memnun|güzel/.test(hay) ? "Olumlu" : /şikayet|kötü|gecik|sorun|iptal/.test(hay) ? "Olumsuz / Dikkat" : "Nötr";
  const actionItems = [];
  if (category === "Fiyat Teklifi") actionItems.push("Kapsam ve yapı/katılımcı bilgisini teyit edip teklif hazırlayın.");
  if (category === "Bina Performans") actionItems.push("Yapı yaşı, kat sayısı, il/ilçe ve proje durumu bilgilerini isteyin.");
  if (urgent) actionItems.push("Aynı gün içinde öncelikli dönüş yapın.");
  if (!actionItems.length) actionItems.push("Mesajı inceleyip uygun şablonla yanıt verin veya CRM'e aktarın.");
  const summary = String(msg.text || msg.subject || "").replace(/\s+/g, " ").trim().slice(0, 220) || "Özetlenecek metin içeriği yok.";
  return {
    provider: "yerel-analiz",
    category,
    urgency: urgent ? "Yüksek" : "Normal",
    sentiment,
    summary,
    actionItems,
    suggestedReplies: [
      `Merhaba, ${category.toLowerCase()} konusundaki iletinizi aldık. Kısa süre içinde dönüş yapacağız.`,
      "Merhaba, kapsamı netleştirmek için uygun olduğunuz bir saat aralığını paylaşabilir misiniz?",
      "Teşekkür ederiz, değerlendirip size yazılı olarak bilgi ileteceğiz.",
    ],
  };
}

function localComposeAssist(action, currentText) {
  const txt = String(currentText || "").trim();
  if (action === "formal") {
    return txt
      ? `Sayın İlgili,\n\n${txt.replace(/^merhaba,?\s*/i, "")}\n\nBilgilerinize sunar, iyi çalışmalar dileriz.`
      : "Sayın İlgili,\n\nTalebiniz tarafımıza ulaşmıştır. Konuyla ilgili değerlendirmemizi en kısa sürede tarafınızla paylaşacağız.\n\nBilgilerinize sunar, iyi çalışmalar dileriz.";
  }
  if (action === "short") {
    const first = txt.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
    return first ? `Merhaba,\n\n${first}\n\nİyi çalışmalar.` : "Merhaba,\n\nİletiniz alındı, en kısa sürede dönüş yapacağız.\n\nİyi çalışmalar.";
  }
  if (action === "followup") {
    return `Merhaba,\n\nÖnceki e-postamız ve talebiniz hakkında güncel durumunuzu öğrenmek isteriz. Ek bir sorunuz veya planlama ihtiyacınız varsa memnuniyetle yardımcı olabiliriz.\n\nİyi çalışmalar dileriz.`;
  }
  if (action === "english") {
    return `Hello,\n\nThank you for reaching out. We have received your message and will get back to you shortly with the requested details.\n\nBest regards,\nDoç. Dr. Onur Özbay / ONOVA Academy\n${SITE_URL}`;
  }
  return `Merhaba,\n\n${txt || "Talebiniz için teşekkür ederiz."}\n\nDetaylı bilgi veya görüşme planlaması için dilediğiniz zaman yanıt verebilirsiniz.\n\nİyi çalışmalar dileriz.`;
}

function buildComposeSeed({ mode = "new", message = null, accountEmail = "", bodyOverride = "", subjectOverride = "", toOverride = "" } = {}) {
  if (!message || mode === "new") {
    return {
      mode: "new",
      to: toOverride || "",
      cc: "",
      bcc: "",
      replyTo: "",
      priority: "normal",
      requestReadReceipt: false,
      subject: subjectOverride || "",
      inReplyTo: "",
      references: [],
      originalFolder: "",
      originalUid: 0,
      draftId: "",
      body: bodyOverride || "",
    };
  }
  if (mode === "draft") {
    return {
      mode: "new",
      to: Array.isArray(message.to) ? message.to.map((a) => a.address || a).join(", ") : String(message.to || ""),
      cc: Array.isArray(message.cc) ? message.cc.map((a) => a.address || a).join(", ") : String(message.cc || ""),
      bcc: Array.isArray(message.bcc) ? message.bcc.map((a) => a.address || a).join(", ") : String(message.bcc || ""),
      replyTo: String(message.replyTo || ""),
      priority: message.priority || "normal",
      requestReadReceipt: Boolean(message.requestReadReceipt),
      subject: String(message.subject || ""),
      inReplyTo: message.inReplyTo || "",
      references: Array.isArray(message.references) ? message.references : [],
      originalFolder: "",
      originalUid: 0,
      draftId: message.id || "",
      body: String(message.text || message.body || ""),
    };
  }
  const subj = String(message.subject || "").trim();
  const self = String(accountEmail || "").toLowerCase();
  const replyBase = message.replyTo?.length ? message.replyTo : (message.from || []);
  const toList = [...new Set(replyBase.map((a) => String(a.address || a).toLowerCase()).filter(Boolean))];
  const refs = [...(Array.isArray(message.references) ? message.references : []), ...(message.messageId ? [message.messageId] : [])].filter(Boolean);
  const dtStr = fmtMailDate(message.date, true);
  const fromStr = fmtAddrLine(message.from);
  const quoted = String(message.text || "").split("\n").map((l) => `> ${l}`).join("\n");
  if (mode === "reply" || mode === "replyAll") {
    const ccList = mode === "replyAll"
      ? [...new Set([...(message.to || []), ...(message.cc || [])].map((a) => String(a.address || a).toLowerCase()).filter((x) => x && x !== self && !toList.includes(x)))]
      : [];
    return {
      mode,
      to: toList.join(", "),
      cc: ccList.join(", "),
      bcc: "",
      replyTo: "",
      priority: "normal",
      requestReadReceipt: false,
      subject: /^re:/i.test(subj) ? subj : `Re: ${subj}`,
      inReplyTo: message.messageId || "",
      references: refs,
      originalFolder: message.folder || "INBOX",
      originalUid: Number(message.uid || 0),
      draftId: "",
      body: `${bodyOverride ? bodyOverride + "\n" : ""}\n\n--- ${dtStr} tarihinde ${fromStr} yazdı ---\n${quoted}`,
    };
  }
  return {
    mode: "forward",
    to: toOverride || "",
    cc: "",
    bcc: "",
    replyTo: "",
    priority: "normal",
    requestReadReceipt: false,
    subject: /^(?:fwd|fw|ilt):/i.test(subj) ? subj : `Fwd: ${subj}`,
    inReplyTo: "",
    references: refs,
    originalFolder: message.folder || "INBOX",
    originalUid: Number(message.uid || 0),
    draftId: "",
    body: `\n\n---------- İletilen ileti ----------\nGönderen: ${fromStr}\nTarih: ${dtStr}\nKonu: ${subj}\n\n${message.text || ""}`,
  };
}

function parseCsvRows(text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const header = lines[0].split(/[,;]/).map((h) => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(/[,;]/).map((c) => c.trim().replace(/^"|"$/g, ""));
    const obj = {};
    header.forEach((h, idx) => { obj[h] = cols[idx] || ""; });
    const email = (obj.email || obj["e-posta"] || obj.eposta || cols[0] || "").trim().toLowerCase();
    if (!email.includes("@")) continue;
    rows.push({
      email,
      name: obj.name || obj["ad soyad"] || obj.ad || "",
      phone: obj.phone || obj.telefon || "",
      company: obj.company || obj.kurum || obj.firma || "",
      group: obj.group || obj.grup || "Müşteriler",
      notes: obj.notes || obj.not || "",
    });
  }
  return rows;
}

export function createMailCenter({
  app,
  db,
  toast,
  initialAccounts = [],
  getSubmissions,
  getCurrentUser,
  getIsAdmin,
  getIsSuperAdmin,
  openSubmission,
  onUnreadChange,
  onNewMail,
}) {
  const callable = httpsCallable(getFunctions(app, "europe-west1"), "onovaakademiMail");
  const canManage = () => {
    if (typeof getIsSuperAdmin === "function" && getIsSuperAdmin()) return true;
    if (typeof getIsAdmin === "function" && getIsAdmin()) return true;
    return true;
  };
  const mergeAccounts = (rows = []) => {
    const accMap = new Map();
    DEFAULT_ACCOUNTS.forEach((a) => accMap.set(a.id, { ...a }));
    rows.forEach((row) => {
      if (!row?.id) return;
      const prev = accMap.get(row.id) || { summary: { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0 }, allowedRoles: ["super_admin", "admin"], hasCredentials: false };
      accMap.set(row.id, { ...prev, ...row, id: row.id });
    });
    return [...accMap.values()];
  };
  let preseededAccounts = Array.isArray(initialAccounts) && initialAccounts.length > 0;

  const state = {
    initialized: false,
    backendStatus: "checking", // checking | online | offline
    backendMessage: "",
    loading: false,
    msgLoading: false,
    error: "",
    accountErrors: [],
    masterKeyConfigured: false,
    wsTab: "mailbox", // mailbox | forms | drafts | contacts | templates | rules | forwarding | archive | tracking | ai | automation | settings
    accounts: mergeAccounts(initialAccounts),
    activeAccountId: "all",
    activeFolder: "INBOX",
    folders: [],
    quota: null,
    filter: "all", // all | unread | flagged | pinned | attachments
    labelFilter: "",
    search: "",
    globalSearch: false,
    searchOpen: false,
    advFrom: "",
    advTo: "",
    advSubject: "",
    advSince: "",
    advBefore: "",
    page: 1,
    total: 0,
    totalPages: 1,
    hasMore: false,
    unseen: 0,
    fullscreenReader: false,
    quickReplyText: "",
    sortBy: "newest", // newest | oldest | unread | attachments
    messages: [],
    selectedKeys: new Set(),
    activeMessageKey: "",
    activeMessage: null,
    activeAnalysis: null,
    viewMode: "html",
    allowRemoteImages: false,
    templates: [],
    contacts: [],
    contactGroupFilter: "all",
    contactSearch: "",
    meta: {},
    rules: [],
    labels: DEFAULT_LABELS.map((l) => ({ ...l })),
    drafts: [],
    scheduled: [],
    blocklist: [],
    forwardingRules: [],
    archiveItems: [],
    tracking: [],
    aiProfiles: DEFAULT_AI_PROFILES.map((p) => ({ ...p })),
    aiReport: "",
    prefs: {
      theme: "light", // light | dark
      undoSendSeconds: 8,
      soundEnabled: true,
      autoPoll: true,
      aiProvider: "auto",
      aiModel: "gpt-4o-mini",
      dailyDigest: false,
      urgentTelegram: false,
      followUpReminder: true,
      telegramBotHandle: "",
      pinnedKeys: [],
      snoozedMap: {}, // key -> epoch ms
      customFolders: {}, // accountId -> string[]
      layout: "3col", // 3col | split | focus
      hideFolders: false,
      fontScale: 100,
    },
    editingAccountId: DEFAULT_ACCOUNTS[0].id,
    showAddAccount: false,
    lastSyncIso: "",
    undoTimer: null,
    pendingSend: null, // { payload, remaining, accountEmail }
  };

  let containerEl = null;
  let pollTimer = null;
  let knownUnseen = null;
  let composeModalEl = null;
  let paletteEl = null;
  let keydownBound = false;

  const call = async (action, payload = {}) => {
    try {
      const { data } = await callable({ action, ...payload });
      state.backendStatus = "online";
      state.backendMessage = "";
      return data;
    } catch (err) {
      const msg = String(err?.message || "E-posta sunucusuna ulaşılamadı.");
      if (/not-found|unavailable|CORS|Failed to fetch|network/i.test(msg + " " + (err?.code || ""))) {
        state.backendStatus = "offline";
        state.backendMessage = "Ortak IMAP/SMTP köprüsü (`onovaakademiMail` Cloud Function) şu anda ulaşılamaz durumda. Lütfen bağlantınızı kontrol edip Yenile'ye basın.";
      }
      throw new Error(msg.replace(/^FirebaseError:\s*/i, ""));
    }
  };

  function persistLocalCache() {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify({
        prefs: state.prefs,
        labels: state.labels,
      }));
    } catch {
      // Ignore quota errors
    }
  }

  function hydrateLocalCache() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || "{}");
      if (raw.prefs) state.prefs = { ...state.prefs, ...raw.prefs };
      if (Array.isArray(raw.labels) && raw.labels.length) state.labels = raw.labels;
    } catch {
      // Ignore parse errors
    }
  }

  async function savePrefs() {
    persistLocalCache();
    try {
      const uid = getCurrentUser()?.uid || "shared";
      await setDoc(doc(db, "mailUserSettings", `${TENANT_ID}_${uid}`), {
        tenantId: TENANT_ID,
        ...state.prefs,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch {
      // Offline cache still persisted
    }
  }

  function totalUnseenAll() {
    return state.accounts.reduce((acc, a) => acc + Number(a.summary?.inboxUnseen || 0), 0);
  }

  function formsCount() {
    return getSubmissions().filter((s) => !s.isArchived && s.status !== "spam" && s.email).length;
  }

  function unansweredQuotesList() {
    const subs = getSubmissions().filter((s) => !s.isArchived && s.status !== "spam");
    return subs.filter((s) => ["new", "awaiting_contact", "callback_later"].includes(s.status || "new"));
  }

  function notifyUnread() {
    const total = totalUnseenAll();
    if (knownUnseen !== null && total > knownUnseen && typeof onNewMail === "function") {
      onNewMail({ count: total - knownUnseen });
    }
    knownUnseen = total;
    if (typeof onUnreadChange === "function") onUnreadChange(total);
  }

  let extrasLoaded = false;
  let extrasPromise = null;

  async function loadExtras(onlyKeys = null, { force = false } = {}) {
    hydrateLocalCache();
    const uid = getCurrentUser()?.uid || "shared";
    const wantsAll = !Array.isArray(onlyKeys) || !onlyKeys.length;
    if (wantsAll && !force) {
      if (extrasLoaded) return;
      if (extrasPromise) return extrasPromise;
    }
    const want = (k) => wantsAll || onlyKeys.includes(k);
    const run = (async () => {
      try {
        const tasks = [];
        const add = (key, promise, apply) => {
          if (!want(key)) return;
          tasks.push(promise.then(apply).catch(() => {}));
        };
        add("templates", getDocs(collection(db, "mailTemplates")), (snap) => {
          state.templates = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        });
        add("contacts", getDocs(collection(db, "mailContacts")), (snap) => {
          state.contacts = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name || a.email).localeCompare(String(b.name || b.email), "tr"));
        });
        add("meta", getDocs(collection(db, "mailMeta")), (snap) => {
          state.meta = {};
          snap.docs.forEach((d) => {
            if (!d.id.startsWith("hourly_scan_")) state.meta[d.id] = d.data();
          });
        });
        add("rules", getDocs(collection(db, "mailRules")), (snap) => {
          state.rules = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        });
        add("labels", getDocs(collection(db, "mailLabels")), (snap) => {
          const loaded = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          state.labels = loaded.length ? loaded : DEFAULT_LABELS.map((l) => ({ ...l }));
        });
        add("drafts", getDocs(collection(db, "mailDrafts")), (snap) => {
          state.drafts = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.updatedAtIso || "").localeCompare(String(a.updatedAtIso || "")));
        });
        add("scheduled", getDocs(collection(db, "mailScheduled")), (snap) => {
          state.scheduled = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => Number(a.scheduledAt || 0) - Number(b.scheduledAt || 0));
        });
        add("blocklist", getDocs(collection(db, "mailSpamBlocklist")), (snap) => {
          state.blocklist = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        });
        add("forwarding", getDocs(collection(db, "mailForwardingRules")), (snap) => {
          state.forwardingRules = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        });
        add("archive", getDocs(collection(db, "mailArchive")), (snap) => {
          state.archiveItems = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.archivedAtIso || "").localeCompare(String(a.archivedAtIso || "")));
        });
        add("tracking", getDocs(collection(db, "mailTracking")), (snap) => {
          state.tracking = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.sentAtIso || "").localeCompare(String(a.sentAtIso || "")));
        });
        add("aiProfiles", getDocs(collection(db, "mailAiProfiles")), (snap) => {
          const loaded = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          state.aiProfiles = loaded.length ? loaded : DEFAULT_AI_PROFILES.map((p) => ({ ...p }));
        });
        add("accounts", (preseededAccounts && !force) ? Promise.resolve(null) : getDocs(collection(db, "mailAccountSettings")), (snap) => {
          if (!snap) return;
          preseededAccounts = false;
          state.accounts = mergeAccounts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          if (!state.accounts.some((a) => a.id === state.editingAccountId) && state.accounts.length) {
            state.editingAccountId = state.accounts[0].id;
          }
        });
        add("prefs", getDoc(doc(db, "mailUserSettings", `${TENANT_ID}_${uid}`)), (prefSnap) => {
          if (prefSnap.exists()) state.prefs = { ...state.prefs, ...prefSnap.data() };
        });
        await Promise.all(tasks);
        if (wantsAll) extrasLoaded = true;
        persistLocalCache();
      } catch {
        // Non-blocking fallback
      } finally {
        if (wantsAll) extrasPromise = null;
      }
    })();
    if (wantsAll) extrasPromise = run;
    return run;
  }

  async function rememberContact(email, name = "") {
    const clean = String(email || "").trim().toLowerCase();
    if (!clean.includes("@")) return;
    if (state.contacts.some((c) => String(c.email || "").toLowerCase() === clean)) return;
    try {
      await setDoc(doc(db, "mailContacts", clean.replace(/[^a-z0-9@._-]/g, "_").slice(0, 100)), {
        tenantId: TENANT_ID,
        email: clean,
        name: String(name || "").trim(),
        phone: "",
        company: "",
        group: "Müşteriler",
        notes: "",
        sentCount: 1,
        createdAt: serverTimestamp(),
      }, { merge: true });
    } catch {
      // Ignore
    }
  }

  async function loadAccounts({ withCounts = true, silent = false } = {}) {
    if (!silent) { state.loading = true; state.error = ""; render(); }
    try {
      const res = await call("accounts", { withCounts });
      if (Array.isArray(res.accounts) && res.accounts.length) {
        const map = new Map(DEFAULT_ACCOUNTS.map((a) => [a.id, { ...a }]));
        res.accounts.forEach((a) => map.set(a.id, { ...(map.get(a.id) || {}), ...a }));
        state.accounts = [...map.values()];
      }
      state.masterKeyConfigured = res.masterKeyConfigured !== false;
      state.lastSyncIso = new Date().toISOString();
      if (!state.accounts.some((a) => a.id === state.editingAccountId) && state.accounts.length) {
        state.editingAccountId = state.accounts[0].id;
      }
      notifyUnread();
    } catch (err) {
      state.error = "";
      // Keep DEFAULT_ACCOUNTS + Firestore-loaded accounts cleanly usable
    } finally {
      state.loading = false;
      if (!silent || state.wsTab === "mailbox") render();
    }
  }

  async function loadMessages({ includeFolders = false, resetPage = false } = {}) {
    if (resetPage) state.page = 1;
    if (state.activeFolder === "PINNED" || state.activeFolder === "SNOOZED") {
      state.msgLoading = false;
      render();
      return;
    }
    if (state.backendStatus === "offline") {
      state.msgLoading = false;
      render();
      return;
    }
    state.msgLoading = true;
    state.selectedKeys.clear();
    render();
    try {
      const params = {
        accountId: state.activeAccountId,
        folder: state.activeFolder,
        page: state.page,
        pageSize: 30,
        filter: state.filter === "pinned" ? "all" : state.filter,
        search: state.search,
        includeFolders,
        from: state.advFrom,
        to: state.advTo,
        subject: state.advSubject,
        since: state.advSince,
        before: state.advBefore,
        advanced: {
          from: state.advFrom,
          to: state.advTo,
          subject: state.advSubject,
          since: state.advSince,
          before: state.advBefore,
        },
      };
      const res = await call("listMessages", params);
      state.messages = res.messages || [];
      state.total = Number(res.total || 0);
      state.totalPages = Math.max(1, Number(res.totalPages || Math.ceil(state.total / 30) || 1));
      state.hasMore = Boolean(res.hasMore);
      state.unseen = Number(res.unseen || 0);
      state.accountErrors = res.errors || [];
      if (Array.isArray(res.folders) && res.folders.length) state.folders = res.folders;
      if (res.quota !== undefined) state.quota = res.quota;
      state.lastSyncIso = new Date().toISOString();
    } catch (err) {
      state.messages = [];
      state.error = state.backendStatus === "offline" ? "" : err.message;
    } finally {
      state.msgLoading = false;
      render();
    }
  }

  async function openMessage(item, { allowRemoteImages = false } = {}) {
    state.activeMessageKey = msgKeyOf(item);
    state.allowRemoteImages = allowRemoteImages;
    state.viewMode = "html";
    state.activeAnalysis = null;
    state.msgLoading = true;
    render();
    try {
      const msg = await call("getMessage", {
        accountId: item.accountId,
        folder: item.folder,
        uid: item.uid,
        markRead: true,
        markSeen: true,
        allowRemoteImages,
      });
      state.activeMessage = msg;
      const idx = state.messages.findIndex((m) => msgKeyOf(m) === state.activeMessageKey);
      if (idx >= 0 && !state.messages[idx].seen) {
        state.messages[idx].seen = true;
        const acc = state.accounts.find((a) => a.id === item.accountId);
        if (acc?.summary?.inboxUnseen > 0) acc.summary.inboxUnseen -= 1;
        notifyUnread();
      }
    } catch (err) {
      toast(err.message, true);
    } finally {
      state.msgLoading = false;
      render();
    }
  }

  function startAutoPoll() {
    if (AUTO_POLL_MS <= 0 || pollTimer) return;
    pollTimer = setInterval(async () => {
      if (!state.prefs.autoPoll || document.hidden || state.backendStatus === "offline") return;
      try {
        await loadAccounts({ withCounts: true, silent: true });
      } catch {
        // Silent
      }
    }, AUTO_POLL_MS);
  }

  function stopAutoPoll() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function isBlocked(msg) {
    const email = fmtSenderEmail(msg.from);
    if (!email) return false;
    return state.blocklist.some((b) => {
      const pat = String(b.pattern || "").toLowerCase().trim();
      if (!pat) return false;
      return pat.startsWith("@") ? email.endsWith(pat) : email === pat;
    });
  }

  function getFilteredMessages() {
    const pinnedSet = new Set(state.prefs.pinnedKeys || []);
    const snoozedMap = state.prefs.snoozedMap || {};
    const now = Date.now();
    let list = [...state.messages];

    if (state.activeFolder === "PINNED") {
      list = list.filter((m) => pinnedSet.has(msgKeyOf(m)));
    } else if (state.activeFolder === "SNOOZED") {
      list = list.filter((m) => Number(snoozedMap[msgKeyOf(m)] || 0) > now);
    } else {
      // Hide actively snoozed items from main inbox
      if (state.activeFolder === "INBOX") {
        list = list.filter((m) => Number(snoozedMap[msgKeyOf(m)] || 0) <= now);
      }
    }
    if (state.filter === "pinned") list = list.filter((m) => pinnedSet.has(msgKeyOf(m)));
    if (state.filter === "unread") list = list.filter((m) => !m.seen);
    if (state.filter === "flagged") list = list.filter((m) => m.flagged);
    if (state.filter === "attachments") list = list.filter((m) => m.hasAttachments);
    if (state.labelFilter) {
      list = list.filter((m) => {
        const meta = state.meta[metaId(m.accountId, m.folder, m.uid)] || {};
        return Array.isArray(meta.tags) && meta.tags.includes(state.labelFilter);
      });
    }
    // Hide spam-blocked unless viewing Junk/Spam
    if (!/junk|spam/i.test(state.activeFolder)) {
      list = list.filter((m) => !isBlocked(m));
    }
    // Float pinned messages to top, then apply user sort choice
    list.sort((a, b) => {
      const pinDiff = Number(pinnedSet.has(msgKeyOf(b))) - Number(pinnedSet.has(msgKeyOf(a)));
      if (pinDiff !== 0) return pinDiff;
      if (state.sortBy === "oldest") return Date.parse(a.date || 0) - Date.parse(b.date || 0);
      if (state.sortBy === "unread") return Number(a.seen) - Number(b.seen) || (Date.parse(b.date || 0) - Date.parse(a.date || 0));
      if (state.sortBy === "attachments") return Number(b.hasAttachments) - Number(a.hasAttachments) || (Date.parse(b.date || 0) - Date.parse(a.date || 0));
      return Date.parse(b.date || 0) - Date.parse(a.date || 0);
    });
    return list;
  }

  function togglePin(key) {
    const set = new Set(state.prefs.pinnedKeys || []);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    state.prefs.pinnedKeys = [...set];
    savePrefs();
    render();
  }

  function snoozeMessage(key, untilMs) {
    state.prefs.snoozedMap = { ...(state.prefs.snoozedMap || {}), [key]: untilMs };
    savePrefs();
    toast(`İleti ertelendi: ${new Date(untilMs).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`);
    render();
  }

  async function toggleLabel(m, labelId) {
    const id = metaId(m.accountId, m.folder, m.uid);
    const cur = state.meta[id] || { tags: [] };
    const tags = new Set(Array.isArray(cur.tags) ? cur.tags : []);
    if (tags.has(labelId)) tags.delete(labelId);
    else tags.add(labelId);
    const next = { tenantId: TENANT_ID, tags: [...tags], updatedAt: serverTimestamp() };
    state.meta[id] = { ...cur, tags: [...tags] };
    try {
      await setDoc(doc(db, "mailMeta", id), next, { merge: true });
    } catch {
      // Cached locally
    }
    render();
  }

  async function executeRealSend(payload, accountEmail) {
    const trackingId = payload.requestReadReceipt ? uidGen("trk") : "";
    const recipients = String(payload.to || "").split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    // Remember contacts
    for (const r of recipients) await rememberContact(r);

    if (trackingId) {
      try {
        await setDoc(doc(db, "mailTracking", trackingId), {
          tenantId: TENANT_ID,
          trackingId,
          accountEmail,
          subject: payload.subject,
          recipients,
          openCount: 0,
          sentAtIso: new Date().toISOString(),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking
      }
    }

    if (state.backendStatus !== "offline") {
      try {
        await call("sendMessage", { ...payload, trackingId });
        toast("E-posta gönderildi.");
        await loadExtras(["tracking", "contacts"]);
        await loadMessages({ includeFolders: false });
        return;
      } catch (err) {
        if (state.backendStatus !== "offline") {
          toast(err.message, true);
          return;
        }
      }
    }

    // Fallback: log to email_logs in Firestore + open default mail client
    try {
      await addDoc(collection(db, "email_logs"), {
        tenantId: TENANT_ID,
        direction: "outbound",
        from: accountEmail,
        to: payload.to,
        cc: payload.cc || "",
        subject: payload.subject,
        body: payload.text || "",
        status: "logged_mailto",
        trackingId: trackingId || null,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking
    }
    const qs = new URLSearchParams();
    if (payload.cc) qs.set("cc", payload.cc);
    if (payload.bcc) qs.set("bcc", payload.bcc);
    qs.set("subject", payload.subject || "");
    qs.set("body", payload.text || "");
    window.location.href = `mailto:${encodeURIComponent(payload.to || "")}?${qs.toString()}`;
    toast("Canlı SMTP bağlı olmadığı için posta uygulamanız açıldı ve gönderim kaydı tutuldu.");
  }

  function queueSendWithUndo(payload, accountEmail) {
    const secs = Number(state.prefs.undoSendSeconds || 0);
    if (secs <= 0) {
      executeRealSend(payload, accountEmail);
      return;
    }
    if (state.undoTimer) clearInterval(state.undoTimer);
    state.pendingSend = { payload, accountEmail, remaining: secs };
    render();
    state.undoTimer = setInterval(() => {
      if (!state.pendingSend) { clearInterval(state.undoTimer); state.undoTimer = null; return; }
      state.pendingSend.remaining -= 1;
      if (state.pendingSend.remaining <= 0) {
        clearInterval(state.undoTimer);
        state.undoTimer = null;
        const job = state.pendingSend;
        state.pendingSend = null;
        render();
        executeRealSend(job.payload, job.accountEmail);
      } else {
        const cdEl = containerEl?.querySelector("#mcUndoCountdown");
        if (cdEl) cdEl.textContent = String(state.pendingSend.remaining);
      }
    }, 1000);
  }

  function cancelPendingSend() {
    if (state.undoTimer) { clearInterval(state.undoTimer); state.undoTimer = null; }
    const job = state.pendingSend;
    state.pendingSend = null;
    render();
    if (job) {
      toast("Gönderim geri alındı.");
      openCompose({
        mode: "new",
        accountId: job.payload.accountId,
        toOverride: job.payload.to,
        subjectOverride: job.payload.subject,
        bodyOverride: job.payload.text,
      });
    }
  }

  function showHeadersModal(msg) {
    const ov = document.createElement("div");
    ov.className = "modal-bg open";
    ov.innerHTML = `<div class="modal-box" style="max-width:740px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;color:#0F172A;">İleti Başlıkları &amp; Güvenlik</h3>
        <button type="button" class="btn btn-outline btn-sm" id="mcHdrClose">Kapat</button>
      </div>
      <div style="font-size:12.5px;margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;">
        <span class="pill ${msg.authResults?.spfPass ? "pill-won" : "pill-muted"}">SPF: ${esc(msg.authResults?.spf || "bilinmiyor")}</span>
        <span class="pill ${msg.authResults?.dkimPass ? "pill-won" : "pill-muted"}">DKIM: ${esc(msg.authResults?.dkim || "bilinmiyor")}</span>
        <span class="pill ${msg.authResults?.dmarcPass ? "pill-won" : "pill-muted"}">DMARC: ${esc(msg.authResults?.dmarc || "bilinmiyor")}</span>
      </div>
      <pre style="background:#0F172A;color:#E2E8F0;padding:14px;border-radius:10px;font-size:11.5px;max-height:58dvh;overflow:auto;white-space:pre-wrap;word-break:break-all;">${esc(msg.rawHeaders || JSON.stringify(msg.headers || { messageId: msg.messageId, date: msg.date }, null, 2))}</pre>
    </div>`;
    ov.querySelector("#mcHdrClose").onclick = () => ov.remove();
    ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  }

  function showAttachmentPreviewModal(att, b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: att.contentType || "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const isImg = /^image\//i.test(att.contentType || "");
    const isPdf = /pdf/i.test(att.contentType || "") || /\.pdf$/i.test(att.filename || "");
    const isTxt = /^text\//i.test(att.contentType || "");

    const ov = document.createElement("div");
    ov.className = "modal-bg open";
    ov.innerHTML = `<div class="modal-box" style="max-width:860px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong style="font-size:14px;">${esc(att.filename)} (${fmtSize(att.size)})</strong>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="mcAttDl">İndir</button>
          <button type="button" class="btn btn-outline btn-sm" id="mcAttClose">Kapat</button>
        </div>
      </div>
      ${isImg ? `<img src="${url}" style="max-width:100%;max-height:70dvh;margin:auto;border-radius:10px;" alt="" />` :
        isPdf ? `<iframe src="${url}" style="width:100%;height:70dvh;border:1px solid #E2E8F0;border-radius:10px;"></iframe>` :
        isTxt ? `<pre style="max-height:65dvh;overflow:auto;background:#F8FAFC;padding:12px;border-radius:8px;white-space:pre-wrap;font-size:12.5px;">${esc(new TextDecoder().decode(bytes).slice(0, 20000))}</pre>` :
        `<div class="empty-state">Bu dosya türü için doğrudan önizleme yok. İndir butonunu kullanabilirsiniz.</div>`}
    </div>`;
    const cleanup = () => { URL.revokeObjectURL(url); ov.remove(); };
    ov.querySelector("#mcAttDl").onclick = () => downloadBase64(att.filename, att.contentType, b64);
    ov.querySelector("#mcAttClose").onclick = cleanup;
    ov.onclick = (e) => { if (e.target === ov) cleanup(); };
    document.body.appendChild(ov);
  }

  function ensureComposeModal() {
    if (composeModalEl) return composeModalEl;
    const div = document.createElement("div");
    div.className = "modal-bg";
    div.id = "mcComposeModal";
    div.innerHTML = `<div class="modal-box" style="max-width:860px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;color:#0F172A;" id="mcCmpTitle">Yeni E-posta</h3>
        <button type="button" class="btn btn-outline btn-sm" id="mcCmpClose">Kapat</button>
      </div>
      <form id="mcCmpForm" style="display:grid;gap:10px;">
        <div class="form-grid">
          <div class="field"><label>Gönderen Hesap</label><select id="mcCmpFrom" class="select"></select></div>
          <div class="field"><label>Öncelik</label>
            <select id="mcCmpPrio" class="select">
              <option value="normal">Normal</option>
              <option value="high">Yüksek</option>
              <option value="low">Düşük</option>
            </select>
          </div>
        </div>
        <div class="field"><label>Alıcı (To) * <span style="font-weight:400;color:#334155;">(virgülle birden fazla)</span></label>
          <input id="mcCmpTo" list="mcContactsList" class="input" required placeholder="ornek@kurum.com" />
          <datalist id="mcContactsList"></datalist>
        </div>
        <div class="form-grid">
          <div class="field"><label>Cc</label><input id="mcCmpCc" list="mcContactsList" class="input" placeholder="İsteğe bağlı" /></div>
          <div class="field"><label>Bcc</label><input id="mcCmpBcc" list="mcContactsList" class="input" placeholder="Gizli kopya" /></div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Konu *</label><input id="mcCmpSubj" class="input" required placeholder="Konu başlığı" /></div>
          <div class="field"><label>Hazır Şablon Uygula</label><select id="mcCmpTpl" class="select"><option value="">Şablon seçin...</option></select></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;align-items:center;">
          <button type="button" class="btn btn-outline btn-sm" data-cmd="bold" title="Kalın"><strong>B</strong></button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="italic" title="İtalik"><em>I</em></button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="underline" title="Altı çizili"><u>U</u></button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="strikeThrough" title="Üstü çizili"><s>S</s></button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="insertUnorderedList" title="Liste">• Liste</button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="insertOrderedList" title="Numaralı liste">1. Liste</button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="justifyLeft" title="Sola">≡</button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="justifyCenter" title="Ortala">☰</button>
          <button type="button" class="btn btn-outline btn-sm" id="mcCmpLinkBtn" title="Bağlantı ekle">Link</button>
          <button type="button" class="btn btn-outline btn-sm" id="mcCmpTableBtn" title="Tablo ekle">Tablo</button>
          <button type="button" class="btn btn-outline btn-sm" data-cmd="removeFormat" title="Biçimlendirmeyi temizle">Temizle</button>
          <span style="flex:1;"></span>
          <select id="mcCmpAiAssist" class="select" style="width:auto;min-height:32px;font-size:12px;">
            <option value="">✨ AI Yazım Asistanı...</option>
            <option value="formal">Daha Resmi Yap</option>
            <option value="short">Kısalt &amp; Özetle</option>
            <option value="followup">Kibar Takip Yaz</option>
            <option value="english">İngilizce Hazırla</option>
            <option value="expand">Detaylandır</option>
          </select>
        </div>
        <div id="mcCmpEditor" contenteditable="true" style="min-height:190px;max-height:340px;overflow-y:auto;border:1px solid #CBD5E1;border-radius:10px;padding:12px;background:#fff;font-size:13.5px;line-height:1.6;outline:none;"></div>
        <div id="mcCmpDrop" style="border:1.5px dashed #CBD5E1;border-radius:10px;padding:10px;background:#F8FAFC;font-size:12px;color:#475569;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span>📎 Dosya eklemek için sürükleyip bırakın (en fazla ${MAX_ATTACH_COUNT} dosya, dosya başı 12 MB)</span>
          <label class="btn btn-outline btn-sm" style="cursor:pointer;margin:0;">Dosya Seç<input id="mcCmpFile" type="file" multiple style="display:none;" /></label>
          <div id="mcCmpFiles" style="width:100%;display:flex;flex-wrap:wrap;gap:6px;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer;"><input id="mcCmpTrack" type="checkbox" /> Okundu bilgisi takibi ekle</label>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <input id="mcCmpSchedAt" type="datetime-local" class="input" style="width:auto;min-height:34px;font-size:12px;" title="Zamanlanmış gönderim tarihi" />
            <button type="button" id="mcCmpSchedBtn" class="btn btn-outline btn-sm">Zamanla</button>
            <button type="button" id="mcCmpDraftBtn" class="btn btn-outline btn-sm">Taslak Kaydet</button>
            <button type="submit" id="mcCmpSendBtn" class="btn btn-primary btn-sm">Gönder</button>
          </div>
        </div>
      </form>
    </div>`;
    document.body.appendChild(div);
    composeModalEl = div;

    div.__files = [];
    const renderFiles = () => {
      const box = div.querySelector("#mcCmpFiles");
      box.innerHTML = div.__files.map((f, i) => `<span class="pill pill-muted">${esc(f.name)} (${fmtSize(f.size)}) <button type="button" data-rmf="${i}" style="border:0;background:transparent;cursor:pointer;font-weight:700;">×</button></span>`).join("");
      box.querySelectorAll("[data-rmf]").forEach((b) => b.onclick = () => { div.__files.splice(Number(b.dataset.rmf), 1); renderFiles(); });
    };
    const addFiles = (fl) => {
      for (const f of fl) {
        if (div.__files.length >= MAX_ATTACH_COUNT) { toast(`En fazla ${MAX_ATTACH_COUNT} dosya eklenebilir.`, true); break; }
        if (f.size > MAX_ATTACH_BYTES) { toast(`${f.name} 12 MB sınırını aşıyor.`, true); continue; }
        div.__files.push(f);
      }
      renderFiles();
    };
    div.querySelector("#mcCmpFile").addEventListener("change", (e) => { addFiles(e.target.files || []); e.target.value = ""; });
    const drop = div.querySelector("#mcCmpDrop");
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.style.borderColor = "#1D4ED8"; });
    drop.addEventListener("dragleave", () => { drop.style.borderColor = "#CBD5E1"; });
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.style.borderColor = "#CBD5E1"; addFiles(e.dataTransfer?.files || []); });

    div.querySelectorAll("[data-cmd]").forEach((b) => b.onclick = () => {
      div.querySelector("#mcCmpEditor").focus();
      document.execCommand(b.dataset.cmd, false, null);
    });
    div.querySelector("#mcCmpLinkBtn").onclick = () => {
      const url = prompt("Bağlantı adresi (https://...):");
      if (url && /^https?:\/\//i.test(url)) {
        div.querySelector("#mcCmpEditor").focus();
        document.execCommand("createLink", false, url);
      }
    };
    div.querySelector("#mcCmpTableBtn").onclick = () => {
      div.querySelector("#mcCmpEditor").focus();
      document.execCommand("insertHTML", false, `<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;margin:8px 0;"><tr><th>Başlık 1</th><th>Başlık 2</th></tr><tr><td>Veri</td><td>Veri</td></tr></table><p></p>`);
    };
    div.querySelector("#mcCmpAiAssist").addEventListener("change", (e) => {
      const act = e.target.value;
      if (!act) return;
      const ed = div.querySelector("#mcCmpEditor");
      const out = localComposeAssist(act, ed.innerText);
      ed.innerHTML = esc(out).replace(/\n/g, "<br>");
      e.target.value = "";
      toast("AI taslak yardımı uygulandı (düzenleyip gönderebilirsiniz).");
    });
    div.querySelector("#mcCmpTpl").addEventListener("change", (e) => {
      const id = e.target.value;
      if (!id) return;
      const allTpls = [...BUILTIN_TEMPLATES, ...state.templates];
      const tpl = allTpls.find((t) => t.id === id);
      if (tpl) {
        const subjEl = div.querySelector("#mcCmpSubj");
        const ed = div.querySelector("#mcCmpEditor");
        if (!subjEl.value) subjEl.value = applyTemplateVars(tpl.subject);
        ed.innerHTML = esc(applyTemplateVars(tpl.body)).replace(/\n/g, "<br>") + (ed.innerHTML ? "<br><br>" + ed.innerHTML : "");
      }
      e.target.value = "";
    });

    const buildPayload = async () => {
      const attachments = [];
      for (const f of div.__files) {
        attachments.push({ filename: f.name, contentType: f.type || "application/octet-stream", contentBase64: await fileToBase64(f) });
      }
      const ed = div.querySelector("#mcCmpEditor");
      const accId = div.querySelector("#mcCmpFrom").value;
      const acc = state.accounts.find((a) => a.id === accId) || state.accounts[0];
      return {
        accountId: accId,
        to: div.querySelector("#mcCmpTo").value.trim(),
        cc: div.querySelector("#mcCmpCc").value.trim(),
        bcc: div.querySelector("#mcCmpBcc").value.trim(),
        subject: div.querySelector("#mcCmpSubj").value.trim(),
        priority: div.querySelector("#mcCmpPrio").value,
        requestReadReceipt: div.querySelector("#mcCmpTrack").checked,
        text: ed.innerText || "",
        html: ed.innerHTML || "",
        inReplyTo: div.__seed?.inReplyTo || "",
        references: div.__seed?.references || [],
        attachments,
        accountEmail: acc?.email || "info@onurozbay.com.tr",
      };
    };

    div.querySelector("#mcCmpDraftBtn").onclick = async () => {
      const p = await buildPayload();
      const id = div.__seed?.draftId || uidGen("drf");
      try {
        await setDoc(doc(db, "mailDrafts", id), {
          tenantId: TENANT_ID,
          accountId: p.accountId,
          to: p.to,
          cc: p.cc,
          bcc: p.bcc,
          subject: p.subject || "(Konusuz Taslak)",
          text: p.text,
          html: p.html,
          priority: p.priority,
          requestReadReceipt: p.requestReadReceipt,
          updatedAtIso: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        }, { merge: true });
        await loadExtras(["drafts"]);
        toast("Taslak Firestore'a kaydedildi.");
        div.classList.remove("open");
        render();
      } catch (err) { toast(err.message, true); }
    };

    div.querySelector("#mcCmpSchedBtn").onclick = async () => {
      const dtVal = div.querySelector("#mcCmpSchedAt").value;
      if (!dtVal) return toast("Lütfen zamanlama tarih ve saati seçin.", true);
      const ts = new Date(dtVal).getTime();
      if (Number.isNaN(ts) || ts < Date.now() + 60_000) return toast("En az 1 dakika ileride bir tarih seçin.", true);
      const p = await buildPayload();
      if (!p.to || !p.subject) return toast("Alıcı ve konu zorunludur.", true);
      try {
        const id = uidGen("sch");
        await setDoc(doc(db, "mailScheduled", id), {
          tenantId: TENANT_ID,
          accountId: p.accountId,
          accountEmail: p.accountEmail,
          to: p.to,
          cc: p.cc,
          bcc: p.bcc,
          subject: p.subject,
          text: p.text,
          html: p.html,
          priority: p.priority,
          scheduledAt: ts,
          status: "pending",
          createdAtIso: new Date().toISOString(),
          createdAt: serverTimestamp(),
        });
        await loadExtras(["scheduled"]);
        toast(`E-posta zamanlandı: ${new Date(ts).toLocaleString("tr-TR")}`);
        div.classList.remove("open");
        state.wsTab = "drafts";
        render();
      } catch (err) { toast(err.message, true); }
    };

    div.querySelector("#mcCmpForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const sendBtn = div.querySelector("#mcCmpSendBtn");
      if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = "Gönderiliyor..."; }
      try {
        const p = await buildPayload();
        div.classList.remove("open");
        if (div.__seed?.draftId) {
          deleteDoc(doc(db, "mailDrafts", div.__seed.draftId)).catch(() => {});
        }
        queueSendWithUndo(p, p.accountEmail);
      } catch (err) {
        toast(err?.message || "İleti hazırlanamadı.", true);
      } finally {
        if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = "Gönder"; }
      }
    });

    const swapComposeSignature = () => {
      const fromId = div.querySelector("#mcCmpFrom")?.value;
      const acc = state.accounts.find((a) => a.id === fromId);
      const ed = div.querySelector("#mcCmpEditor");
      if (!ed) return;
      const oldWrap = ed.querySelector("[data-mc-sig-wrap]");
      const mode = div.__seed?.mode || "new";
      const rawSigHtml = acc?.signatureEnabled !== false
        ? (mode === "reply" || mode === "replyAll"
            ? (acc?.signatureReplyHtml || esc(acc?.signatureReplyText || acc?.signatureText || "").replace(/\n/g, "<br>"))
            : (acc?.signatureHtml || esc(acc?.signatureText || "").replace(/\n/g, "<br>")))
        : "";
      const sigHtml = rawSigHtml ? sanitizeRichHtml(rawSigHtml, { blockRemote: false }).html : "";
      if (oldWrap) {
        if (sigHtml) oldWrap.innerHTML = sigHtml;
        else oldWrap.remove();
      } else if (sigHtml) {
        ed.insertAdjacentHTML("beforeend", `<br><br><div data-mc-sig-wrap="1" style="border-top:1px solid #E2E8F0;padding-top:10px;">${sigHtml}</div>`);
      }
    };
    div.querySelector("#mcCmpFrom")?.addEventListener("change", swapComposeSignature);

    div.querySelector("#mcCmpClose").onclick = () => div.classList.remove("open");
    div.onclick = (e) => { if (e.target === div) div.classList.remove("open"); };
    return div;
  }

  function openCompose(opts = {}) {
    const div = ensureComposeModal();
    const seed = buildComposeSeed({
      ...opts,
      accountEmail: state.accounts.find((a) => a.id === (opts.accountId || state.activeAccountId))?.email || state.accounts[0]?.email || "",
    });
    div.__seed = seed;
    div.__files = [];
    div.querySelector("#mcCmpFiles").innerHTML = "";
    const fromSel = div.querySelector("#mcCmpFrom");
    fromSel.innerHTML = state.accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.displayName)} &lt;${esc(a.email)}&gt;</option>`).join("");
    fromSel.value = opts.accountId && state.accounts.some((a) => a.id === opts.accountId) ? opts.accountId : (state.activeAccountId !== "all" ? state.activeAccountId : state.accounts[0]?.id || "");
    const tplSel = div.querySelector("#mcCmpTpl");
    tplSel.innerHTML = `<option value="">Şablon seçin...</option>` + [...BUILTIN_TEMPLATES, ...state.templates].map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("");
    const dl = div.querySelector("#mcContactsList");
    dl.innerHTML = state.contacts.map((c) => `<option value="${esc(c.email)}">${esc(c.name || c.company || "")}</option>`).join("");
    div.querySelector("#mcCmpTo").value = seed.to;
    div.querySelector("#mcCmpCc").value = seed.cc;
    div.querySelector("#mcCmpBcc").value = seed.bcc;
    div.querySelector("#mcCmpSubj").value = seed.subject;
    div.querySelector("#mcCmpPrio").value = seed.priority;
    div.querySelector("#mcCmpTrack").checked = Boolean(seed.requestReadReceipt);
    const acc = state.accounts.find((a) => a.id === fromSel.value);
    const rawSigHtml = acc?.signatureEnabled !== false
      ? (seed.mode === "reply" || seed.mode === "replyAll"
          ? (acc?.signatureReplyHtml || esc(acc?.signatureReplyText || acc?.signatureText || "").replace(/\n/g, "<br>"))
          : (acc?.signatureHtml || esc(acc?.signatureText || "").replace(/\n/g, "<br>")))
      : "";
    const sigHtml = rawSigHtml ? sanitizeRichHtml(rawSigHtml, { blockRemote: false }).html : "";
    div.querySelector("#mcCmpEditor").innerHTML = `${esc(seed.body).replace(/\n/g, "<br>")}${sigHtml ? `<br><br><div data-mc-sig-wrap="1" style="border-top:1px solid #E2E8F0;padding-top:10px;">${sigHtml}</div>` : ""}`;
    div.querySelector("#mcCmpTitle").textContent = seed.mode === "reply" ? "Yanıtla" : seed.mode === "replyAll" ? "Tümünü Yanıtla" : seed.mode === "forward" ? "İlet" : "Yeni E-posta";
    div.classList.add("open");
    setTimeout(() => div.querySelector(seed.to ? "#mcCmpEditor" : "#mcCmpTo").focus(), 40);
  }

  function openCommandPalette() {
    if (paletteEl) { paletteEl.remove(); paletteEl = null; }
    const cmds = [
      { label: "Yeni E-posta Yaz", hint: "C", run: () => openCompose({}) },
      { label: "Posta Kutusu (Tümü)", hint: "", run: () => { state.wsTab = "mailbox"; state.activeAccountId = "all"; state.activeFolder = "INBOX"; render(); } },
      ...state.accounts.map((a) => ({ label: `Hesap: ${a.email}`, hint: "Geç", run: () => { state.wsTab = "mailbox"; state.activeAccountId = a.id; state.activeFolder = "INBOX"; loadMessages({ includeFolders: true, resetPage: true }); } })),
      { label: "Zamanlanmış & Taslaklar", hint: `${state.scheduled.length + state.drafts.length}`, run: () => { state.wsTab = "drafts"; render(); } },
      { label: "Adres Defteri / Kişiler", hint: `${state.contacts.length}`, run: () => { state.wsTab = "contacts"; render(); } },
      { label: "Şablonlar", hint: "", run: () => { state.wsTab = "templates"; render(); } },
      { label: "Kurallar & Spam Kalkanı", hint: "", run: () => { state.wsTab = "rules"; render(); } },
      { label: "Otomatik Yönlendirme", hint: "", run: () => { state.wsTab = "forwarding"; render(); } },
      { label: "Kota & Arşiv", hint: "", run: () => { state.wsTab = "archive"; render(); } },
      { label: "Takip, Okundu & Cevapsız Teklifler", hint: "", run: () => { state.wsTab = "tracking"; render(); } },
      { label: "Akıllı Özet & Yönetici Raporu", hint: "", run: () => { state.wsTab = "ai"; render(); } },
      { label: "Otomasyon, Telegram & MCP", hint: "", run: () => { state.wsTab = "automation"; render(); } },
      { label: "Hesaplar & İmzalar", hint: "", run: () => { state.wsTab = "settings"; render(); } },
      { label: state.prefs.theme === "dark" ? "Açık Temaya Geç" : "Koyu Temaya Geç", hint: "Tema", run: () => { state.prefs.theme = state.prefs.theme === "dark" ? "light" : "dark"; savePrefs(); render(); } },
    ];
    const ov = document.createElement("div");
    ov.className = "modal-bg open";
    ov.innerHTML = `<div class="modal-box" style="max-width:520px;padding:14px;">
      <input id="mcPalQ" class="input" placeholder="Komut, klasör veya hesap ara... (Esc kapat)" autofocus />
      <div id="mcPalList" style="margin-top:10px;max-height:52dvh;overflow-y:auto;display:grid;gap:4px;"></div>
    </div>`;
    const listEl = ov.querySelector("#mcPalList");
    const renderItems = (q = "") => {
      const f = cmds.filter((c) => c.label.toLocaleLowerCase("tr-TR").includes(q.toLocaleLowerCase("tr-TR")));
      listEl.innerHTML = f.map((c, i) => `<button type="button" data-pi="${i}" class="btn btn-outline" style="justify-content:space-between;width:100%;font-weight:500;"><span>${esc(c.label)}</span><span style="font-size:11px;color:#334155;">${esc(c.hint)}</span></button>`).join("") || `<div class="empty-state">Eşleşme yok.</div>`;
      listEl.querySelectorAll("[data-pi]").forEach((b) => b.onclick = () => { const cmd = f[Number(b.dataset.pi)]; ov.remove(); paletteEl = null; cmd?.run(); });
    };
    renderItems();
    ov.querySelector("#mcPalQ").addEventListener("input", (e) => renderItems(e.target.value));
    ov.onclick = (e) => { if (e.target === ov) { ov.remove(); paletteEl = null; } };
    document.body.appendChild(ov);
    paletteEl = ov;
    setTimeout(() => ov.querySelector("#mcPalQ")?.focus(), 20);
  }

  function showShortcutsModal() {
    const existing = document.getElementById("mcShortcutsModal");
    if (existing) { existing.remove(); return; }
    const rows = [
      ["j / k", "Sonraki / Önceki e-postayı aç"],
      ["c", "Yeni e-posta yaz"],
      ["r / a / f", "Yanıtla / Tümünü Yanıtla / İlet"],
      ["e", "Seçili iletiyi arşivle"],
      ["s / u", "Yıldızla / Okunmadı işaretle"],
      ["# / Delete", "Seçili iletiyi sil"],
      ["x", "Okuma alanını büyüt / daralt (Odak)"],
      ["z", "Klasör sütununu gizle / göster"],
      ["/", "Arama kutusuna odaklan"],
      ["Ctrl+K", "Komut paleti"],
      ["Esc", "Tam ekran / odak / modal kapat"],
    ];
    const ov = document.createElement("div");
    ov.id = "mcShortcutsModal";
    ov.className = "modal-bg open";
    ov.innerHTML = `<div class="modal-box" style="max-width:460px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;">Klavye Kısayolları</h3>
        <button type="button" class="btn btn-outline btn-sm" id="mcScClose">Kapat</button>
      </div>
      <div style="display:grid;gap:6px;font-size:13px;">
        ${rows.map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 8px;border-bottom:1px solid #E2E8F0;"><span>${esc(v)}</span><kbd style="background:#F1F5F9;border:1px solid #94A3B8;border-radius:6px;padding:2px 7px;font-size:11.5px;font-weight:700;">${esc(k)}</kbd></div>`).join("")}
      </div>
    </div>`;
    ov.querySelector("#mcScClose").onclick = () => ov.remove();
    ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  }

  function stepMessage(dir) {
    const list = getFilteredMessages();
    if (!list.length) return;
    const idx = list.findIndex((it) => msgKeyOf(it) === state.activeMessageKey);
    const nextIdx = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + dir));
    if (nextIdx !== idx || idx < 0) openMessage(list[nextIdx]);
  }

  function bindGlobalShortcuts() {
    if (keydownBound) return;
    keydownBound = true;
    document.addEventListener("keydown", (e) => {
      if (!containerEl || !containerEl.isConnected || !containerEl.offsetParent) return;
      if (!containerEl.querySelector(".mc-shell")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCommandPalette();
        return;
      }
      if (e.key === "Escape") {
        if (document.getElementById("mcShortcutsModal")) { document.getElementById("mcShortcutsModal").remove(); return; }
        if (paletteEl) { paletteEl.remove(); paletteEl = null; return; }
        if (composeModalEl?.classList.contains("open")) { composeModalEl.classList.remove("open"); return; }
        if (state.fullscreenReader) { state.fullscreenReader = false; render(); return; }
        if (state.prefs.layout === "focus") { state.prefs.layout = "3col"; savePrefs(); render(); return; }
      }
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
      const k = e.key;
      if (k === "c") openCompose({});
      else if (k === "r" && state.activeMessage) openCompose({ mode: "reply", message: state.activeMessage, accountId: state.activeMessage.accountId });
      else if (k === "a" && state.activeMessage) openCompose({ mode: "replyAll", message: state.activeMessage, accountId: state.activeMessage.accountId });
      else if (k === "f" && state.activeMessage) openCompose({ mode: "forward", message: state.activeMessage, accountId: state.activeMessage.accountId });
      else if (k === "j") stepMessage(1);
      else if (k === "k") stepMessage(-1);
      else if (k === "x") { state.prefs.layout = state.prefs.layout === "focus" ? "3col" : "focus"; savePrefs(); render(); }
      else if (k === "z") { state.prefs.hideFolders = !state.prefs.hideFolders; savePrefs(); render(); }
      else if (k === "e" && state.activeMessage) containerEl.querySelector("#mcArchiveBtn")?.click();
      else if (k === "s" && state.activeMessage) containerEl.querySelector("#mcStarBtn")?.click();
      else if (k === "u" && state.activeMessage) containerEl.querySelector("#mcMarkUnreadBtn")?.click();
      else if ((k === "#" || k === "Delete") && state.activeMessage) containerEl.querySelector("#mcDeleteBtn")?.click();
      else if (k === "?") showShortcutsModal();
      else if (k === "/") { e.preventDefault(); containerEl?.querySelector("#mcSearchInput")?.focus(); }
    });
  }

  function renderBackendBanner() {
    if (state.backendStatus === "online") return "";
    return `
      <div class="card card-pad" style="margin-bottom:14px;border-color:#BFDBFE;background:#EFF6FF;color:#1E3A8A;font-size:12.5px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <strong>E-posta Çalışma Alanı Aktif (Canlı IMAP/SMTP Köprüsü Bekliyor):</strong>
          Kişiler, şablonlar, etiketler, kurallar, spam kalkanı, yönlendirme, taslaklar, zamanlanmış kuyruk, imzalar, AI yerel analiz, CRM formları, komut paleti (<code>Ctrl+K</code>) ve tema ayarları <strong>şu anda Firestore üzerinden çalışıyor</strong>.
          Canlı gelen/giden IMAP/SMTP kutuları için Firebase <code>onova-9bf07</code> projesinin Blaze planına yükseltilmesi, <code>functions-mail/</code> dağıtılması ve <code>onurozbay.com.tr</code> / <code>onovaakademi.com.tr</code> MX kayıtlarının aktif edilmesi gerekir.
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="mcRetryBackendBtn" class="btn btn-primary btn-sm">Bağlantıyı Yeniden Dene</button>
          <a href="${WEBMAIL_URL}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Webmail ↗</a>
        </div>
      </div>`;
  }

  function renderAccountStrip() {
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:14px;">
      ${state.accounts.map((a) => `
        <button type="button" data-mc-acc="${esc(a.id)}" class="card card-pad" style="text-align:left;cursor:pointer;padding:12px 14px;border-left:4px solid ${esc(a.color || "#1D4ED8")};${state.activeAccountId === a.id ? "outline:2px solid #1D4ED8;background:#EFF6FF;" : ""}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong style="font-size:13px;color:var(--mc-ink,#0F172A);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(a.displayName)}</strong>
            <span class="pill ${a.summary?.ok ? "pill-won" : "pill-muted"}">${a.summary?.ok ? `${a.summary.inboxUnseen} okunmamış` : "Bağlantı bekliyor"}</span>
          </div>
          <div style="font-size:12px;color:var(--mc-muted,#64748B);margin-top:3px;">${esc(a.email)}</div>
          <div style="font-size:11px;color:var(--mc-muted,#64748B);margin-top:4px;">${esc(a.department || "")} · Kota: ${a.quotaLimitMb || 1024} MB</div>
        </button>`).join("")}
    </div>`;
  }

  function renderMailboxBody() {
    const pinnedSet = new Set(state.prefs.pinnedKeys || []);
    const list = getFilteredMessages();
    const dark = state.prefs.theme === "dark";
    const folders = state.folders.length ? state.folders : [
      { path: "INBOX", role: "inbox", name: "Gelen Kutusu" },
      { path: "Sent", role: "sent", name: "Gönderilmiş" },
      { path: "Drafts", role: "drafts", name: "Taslaklar" },
      { path: "Archive", role: "archive", name: "Arşiv" },
      { path: "Junk", role: "junk", name: "Gereksiz (Spam)" },
      { path: "Trash", role: "trash", name: "Çöp Kutusu" },
    ];
    const m = state.activeMessage;
    const mKey = m ? msgKeyOf(m) : "";
    const mIdx = list.findIndex((it) => msgKeyOf(it) === mKey);
    const mMeta = m ? (state.meta[metaId(m.accountId, m.folder, m.uid)] || {}) : {};
    const mTags = new Set(Array.isArray(mMeta.tags) ? mMeta.tags : []);
    const customFolders = state.prefs.customFolders?.[state.activeAccountId] || [];
    const layout = state.prefs.layout || "3col";
    const hideFolders = Boolean(state.prefs.hideFolders) || layout === "focus";
    const fontScale = Math.min(150, Math.max(85, Number(state.prefs.fontScale || 100)));
    const gridCls = `mc-grid layout-${layout}${hideFolders ? " no-folders" : ""}`;

    return `
      ${renderAccountStrip()}
      ${(state.error || (state.accountErrors && state.accountErrors.length)) ? `<div class="card card-pad" style="margin-bottom:12px;border-color:#DC2626;background:#FEF2F2;color:#7F1D1D;font-size:12.5px;">
        <strong>Posta sunucusu uyarısı:</strong> ${esc(state.error || state.accountErrors.map((e) => `${e.accountId}: ${e.error}`).join(" · "))}
      </div>` : ""}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 12px;background:var(--mc-surface,#fff);border:1.5px solid var(--mc-border,#94A3B8);border-radius:12px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="mcToggleFoldersBtn" class="btn btn-sm ${hideFolders ? "btn-outline" : "btn-navy"}" title="Klasörleri gizle/göster (Z)">☰ Klasörler</button>
          <button type="button" class="btn btn-sm ${layout === "3col" ? "btn-primary" : "btn-outline"}" data-mc-layout="3col" title="3 Sütun görünüm">◫ 3 Sütun</button>
          <button type="button" class="btn btn-sm ${layout === "split" ? "btn-primary" : "btn-outline"}" data-mc-layout="split" title="Üstte liste, altta geniş okuma">▤ Üst/Alt Geniş</button>
          <button type="button" class="btn btn-sm ${layout === "focus" ? "btn-primary" : "btn-outline"}" data-mc-layout="focus" title="Okuma alanını büyüt (X)">⤢ Odak Okuma</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;">
          <span style="color:var(--mc-muted,#334155);font-weight:600;">${state.total ? `${state.total} ileti` : "Hazır"}</span>
          <button type="button" id="mcShortcutsBtn" class="btn btn-outline btn-sm" title="Klavye kısayolları (?)">? Kısayollar</button>
        </div>
      </div>
      <div class="${gridCls}">
        <!-- Folder & Label Pane -->
        <aside class="card card-pad mc-pane-folders" style="padding:12px;display:grid;gap:10px;">
          <button type="button" id="mcSideComposeBtn" class="btn btn-primary" style="width:100%;">+ Yeni E-posta</button>
          <div style="display:grid;gap:3px;">
            <button type="button" class="btn btn-sm ${state.activeAccountId === "all" && state.activeFolder === "INBOX" ? "btn-navy" : "btn-outline"}" style="justify-content:space-between;" data-mc-acc="all"><span>Tüm Hesaplar</span><span>${totalUnseenAll()}</span></button>
            ${folders.map((f) => `<button type="button" class="btn btn-sm ${state.activeFolder === f.path ? "btn-navy" : "btn-outline"}" style="justify-content:space-between;" data-mc-folder="${esc(f.path)}"><span>${esc(folderTitle(f))}</span>${f.unseen ? `<span>${f.unseen}</span>` : ""}</button>`).join("")}
            <button type="button" class="btn btn-sm ${state.activeFolder === "PINNED" ? "btn-navy" : "btn-outline"}" style="justify-content:space-between;" data-mc-folder="PINNED"><span>📌 Sabitlenenler</span><span>${pinnedSet.size}</span></button>
            <button type="button" class="btn btn-sm ${state.activeFolder === "SNOOZED" ? "btn-navy" : "btn-outline"}" style="justify-content:space-between;" data-mc-folder="SNOOZED"><span>⏰ Ertelenenler</span><span>${Object.values(state.prefs.snoozedMap || {}).filter((t) => t > Date.now()).length}</span></button>
            ${customFolders.map((cf) => `<div style="display:flex;gap:3px;align-items:center;">
              <button type="button" class="btn btn-sm ${state.activeFolder === cf ? "btn-navy" : "btn-outline"}" style="justify-content:space-between;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;" data-mc-folder="${esc(cf)}"><span>📁 ${esc(cf)}</span></button>
              <button type="button" class="btn btn-outline btn-sm" style="min-height:30px;padding:0 6px;font-size:11px;" title="Klasörü yeniden adlandır" data-mc-renfolder="${esc(cf)}">✎</button>
              <button type="button" class="btn btn-danger btn-sm" style="min-height:30px;padding:0 6px;font-size:11px;" title="Klasörü sil" data-mc-delfolder="${esc(cf)}">×</button>
            </div>`).join("")}
          </div>
          <button type="button" id="mcNewFolderBtn" class="btn btn-outline btn-sm">+ Yeni Klasör</button>
          <div style="border-top:1px solid ${dark ? "#334155" : "#E2E8F0"};padding-top:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:#334155;">Etiketler</strong>
              <button type="button" id="mcAddLabelBtn" class="btn btn-outline btn-sm" style="min-height:24px;padding:0 7px;font-size:11px;">+</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              <button type="button" class="tag-chip ${!state.labelFilter ? "active" : ""}" data-mc-lbl="">Tümü</button>
              ${state.labels.map((l) => `<button type="button" class="tag-chip ${state.labelFilter === l.id ? "active" : ""}" data-mc-lbl="${esc(l.id)}" style="border-left:3px solid ${esc(l.color)};">${esc(l.label)}</button>`).join("")}
            </div>
          </div>
        </aside>

        <!-- Message List Pane -->
        <section class="card mc-pane-list" style="overflow:hidden;">
          <div style="padding:10px;border-bottom:1px solid var(--mc-border,#CBD5E1);display:grid;gap:8px;">
            <div style="display:flex;gap:6px;">
              <input id="mcSearchInput" class="input" placeholder="Ara... (/ odakla, Enter ara)" value="${esc(state.search)}" />
              <select id="mcSortSel" class="select" style="width:auto;min-height:36px;font-size:12px;" title="Sırala">
                <option value="newest" ${state.sortBy === "newest" ? "selected" : ""}>En yeni</option>
                <option value="oldest" ${state.sortBy === "oldest" ? "selected" : ""}>En eski</option>
                <option value="unread" ${state.sortBy === "unread" ? "selected" : ""}>Okunmamış önce</option>
                <option value="attachments" ${state.sortBy === "attachments" ? "selected" : ""}>Ekli önce</option>
              </select>
              <button type="button" id="mcAdvToggleBtn" class="btn btn-outline btn-sm" title="Gelişmiş arama">Filtre</button>
            </div>
            ${state.searchOpen ? `
              <div style="display:grid;gap:6px;padding:8px;background:var(--mc-surface-soft,#F8FAFC);border:1px solid var(--mc-border,#CBD5E1);border-radius:8px;font-size:12px;">
                <input id="mcAdvFrom" class="input" placeholder="Gönderen" value="${esc(state.advFrom)}" />
                <input id="mcAdvSubj" class="input" placeholder="Konu" value="${esc(state.advSubject)}" />
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <input id="mcAdvSince" type="date" class="input" value="${esc(state.advSince)}" />
                  <input id="mcAdvBefore" type="date" class="input" value="${esc(state.advBefore)}" />
                </div>
                <div style="display:flex;gap:6px;justify-content:flex-end;">
                  <button type="button" id="mcAdvClearBtn" class="btn btn-outline btn-sm">Temizle</button>
                  <button type="button" id="mcAdvApplyBtn" class="btn btn-primary btn-sm">Uygula</button>
                </div>
              </div>` : ""}
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              ${[["all", "Tümü"], ["unread", "Okunmamış"], ["flagged", "Yıldızlı"], ["pinned", "Sabit"], ["attachments", "Ekli"]].map(([k, l]) => `<button type="button" class="r-pill ${state.filter === k ? "active" : ""}" style="padding:4px 9px;font-size:11px;" data-mc-flt="${k}">${l}</button>`).join("")}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">
              <label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;padding:0 4px;cursor:pointer;">
                <input type="checkbox" id="mcSelectAll" ${list.length && list.every((it) => state.selectedKeys.has(msgKeyOf(it))) ? "checked" : ""} />
                Tümü${state.selectedKeys.size ? ` (${state.selectedKeys.size})` : ""}
              </label>
              <button type="button" class="btn btn-outline btn-sm" data-mc-bulk="read">Okundu</button>
              <button type="button" class="btn btn-outline btn-sm" data-mc-bulk="unread">Okunmadı</button>
              <button type="button" class="btn btn-outline btn-sm" data-mc-bulk="star">Yıldız</button>
              <button type="button" class="btn btn-outline btn-sm" data-mc-bulk="unstar">Yıldız Kaldır</button>
              <button type="button" class="btn btn-outline btn-sm" data-mc-bulk="archive">Arşiv</button>
              ${/junk|spam|gereksiz/i.test(state.activeFolder)
                ? `<button type="button" class="btn btn-teal btn-sm" data-mc-bulk="notspam">Spam Değil</button>`
                : `<button type="button" class="btn btn-outline btn-sm" data-mc-bulk="spam">Spam</button>`}
              <button type="button" class="btn btn-danger btn-sm" data-mc-bulk="delete">${/trash|çöp|deleted|junk|spam|gereksiz/i.test(state.activeFolder) ? "Kalıcı Sil" : "Sil"}</button>
              <select id="mcBulkMoveSel" class="select" style="width:auto;min-height:30px;font-size:11.5px;padding:2px 6px;">
                <option value="">Taşı...</option>
                ${folders.filter((f) => f.path !== state.activeFolder).map((f) => `<option value="${esc(f.role || f.path)}" data-path="${esc(f.path)}">${esc(folderTitle(f))}</option>`).join("")}
                ${customFolders.filter((cf) => cf !== state.activeFolder).map((cf) => `<option value="${esc(cf)}">${esc(cf)}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-outline btn-sm" id="mcMarkAllReadBtn" title="Bu klasördeki tüm iletileri okundu yap">Tümünü Okundu</button>
              ${/trash|junk|spam|çöp|gereksiz|deleted/i.test(state.activeFolder) ? `<button type="button" class="btn btn-danger btn-sm" id="mcEmptyFolderBtn" title="Klasördeki tüm iletileri kalıcı olarak sil">Klasörü Boşalt</button>` : ""}
              <button type="button" class="btn btn-outline btn-sm" id="mcRunRulesBtn" title="Kuralları bu klasöre uygula">Kuralları Çalıştır</button>
            </div>
          </div>
          <div class="mc-list-scroll">
            ${state.msgLoading ? `<div style="padding:14px;display:grid;gap:10px;">${[1,2,3,4,5].map(() => `<div class="mc-skel"></div>`).join("")}</div>` :
              list.length ? list.map((it) => {
                const k = msgKeyOf(it);
                const pinned = pinnedSet.has(k);
                const im = state.meta[metaId(it.accountId, it.folder, it.uid)] || {};
                return `<div class="inbox-item ${state.activeMessageKey === k ? "active" : ""} ${!it.seen ? "unread" : ""}" data-mc-open="${esc(k)}" style="display:flex;gap:8px;align-items:flex-start;">
                  <input type="checkbox" data-mc-sel="${esc(k)}" ${state.selectedKeys.has(k) ? "checked" : ""} style="margin-top:4px;flex-shrink:0;" />
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                      <strong class="ii-name" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pinned ? "📌 " : ""}${esc(fmtSender(it.from))}</strong>
                      <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                        <span style="font-size:11px;color:#334155;white-space:nowrap;">${fmtMailDate(it.date)}</span>
                        <button type="button" data-mc-rowstar="${esc(k)}" title="${it.flagged ? "Yıldızı kaldır" : "Yıldızla"}" style="border:0;background:transparent;cursor:pointer;font-size:13px;line-height:1;padding:1px 3px;color:${it.flagged ? "#D97706" : "#64748B"};">${it.flagged ? "★" : "☆"}</button>
                        <button type="button" data-mc-rowdel="${esc(k)}" title="Sil" style="border:0;background:transparent;cursor:pointer;font-size:12px;line-height:1;padding:1px 4px;color:#DC2626;font-weight:700;">×</button>
                      </div>
                    </div>
                    <div style="font-size:12.5px;font-weight:${it.seen ? "500" : "700"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.subject || "(Konusuz)")}</div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px;">
                      ${it.hasAttachments ? `<span class="pill pill-muted">📎 Ek</span>` : ""}
                      ${(im.tags || []).map((tid) => { const lbl = state.labels.find((x) => x.id === tid); return lbl ? `<span class="pill" style="background:${esc(lbl.color)}20;color:${esc(lbl.color)};">${esc(lbl.label)}</span>` : ""; }).join("")}
                    </div>
                  </div>
                </div>`;
              }).join("") :
              `<div class="empty-state">
                ${state.backendStatus === "offline"
                  ? `<strong style="display:block;color:var(--mc-ink,#0F172A);margin-bottom:6px;">Ortak IMAP/SMTP köprüsüne bağlanılamadı</strong>Gelen e-postalar <code>onovaakademiMail</code> ortak servisine ulaşıldığında burada listelenecektir (her iki site tek kasa üzerinden paralel çalışır).<br><br>Şu anda sol üstteki <strong>Yeni E-posta</strong>, <strong>Formlardan Gelenler</strong>, <strong>Kişiler</strong>, <strong>Şablonlar</strong>, <strong>Kurallar</strong>, <strong>Yönlendirme</strong>, <strong>Arşiv</strong> ve <strong>Akıllı Rapor</strong> modüllerini kullanabilirsiniz.`
                  : "Bu görünümde ileti bulunamadı."}
              </div>`}
          </div>
          ${state.total > 0 ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:8px 12px;border-top:1px solid var(--mc-border,#CBD5E1);background:var(--mc-surface-soft,#F8FAFC);font-size:12px;">
            <button type="button" id="mcPagePrevBtn" class="btn btn-outline btn-sm" ${state.page <= 1 ? "disabled" : ""}>← Önceki</button>
            <span style="font-weight:700;color:var(--mc-ink,#0F172A);">Sayfa ${state.page} / ${state.totalPages} (${state.total})</span>
            <button type="button" id="mcPageNextBtn" class="btn btn-outline btn-sm" ${state.page >= state.totalPages ? "disabled" : ""}>Sonraki →</button>
          </div>` : ""}
        </section>

        <!-- Reading Pane -->
        <section class="card card-pad mc-pane-reader${state.fullscreenReader ? " mc-reader-fullscreen" : ""}">
          ${!m ? `<div class="empty-state" style="padding:70px 20px;">
            <strong style="display:block;font-size:16px;color:var(--mc-ink,#0F172A);margin-bottom:6px;">Okuma Alanı</strong>
            Bir ileti seçtiğinizde gövde, SPF/DKIM/DMARC güvenlik rozetleri, ek önizleme, takvim kartı, hızlı yanıt ve AI analizi burada görünür.
            <div style="margin-top:16px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="mcEmptyComposeBtn">+ Yeni E-posta</button>
              <button type="button" class="btn btn-outline btn-sm" id="mcEmptyPaletteBtn">Komut Paleti (Ctrl+K)</button>
            </div>
          </div>` : `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;margin-bottom:12px;border-radius:10px;background:var(--mc-surface-soft,#F8FAFC);border:1px solid var(--mc-border,#CBD5E1);">
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                ${(layout === "focus" || state.fullscreenReader) ? `<button type="button" id="mcBackToListBtn" class="btn btn-navy btn-sm">← Listeye Dön</button>` : ""}
                <button type="button" id="mcPrevMsgBtn" class="btn btn-outline btn-sm" ${mIdx <= 0 ? "disabled" : ""} title="Önceki ileti (K)">←</button>
                <button type="button" id="mcNextMsgBtn" class="btn btn-outline btn-sm" ${(mIdx < 0 || mIdx >= list.length - 1) ? "disabled" : ""} title="Sonraki ileti (J)">→</button>
                <button type="button" id="mcZoomOutBtn" class="btn btn-outline btn-sm" title="Yazıyı küçült">A−</button>
                <span style="font-size:11.5px;font-weight:700;min-width:38px;text-align:center;color:var(--mc-ink,#0F172A);">${fontScale}%</span>
                <button type="button" id="mcZoomInBtn" class="btn btn-outline btn-sm" title="Yazıyı büyüt">A+</button>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                <button type="button" id="mcExpandReaderBtn" class="btn btn-sm ${layout === "focus" ? "btn-primary" : "btn-outline"}" title="Okuma alanını genişlet/daralt (X)">${layout === "focus" ? "⤡ Daralt" : "⤢ Büyüt"}</button>
                <button type="button" id="mcFullscreenReaderBtn" class="btn btn-sm ${state.fullscreenReader ? "btn-navy" : "btn-outline"}" title="Tam ekran okuma (Esc çık)">${state.fullscreenReader ? "✕ Tam Ekrandan Çık" : "⛶ Tam Ekran"}</button>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;border-bottom:1px solid var(--mc-border,#CBD5E1);padding-bottom:12px;">
              <div>
                <h2 style="font-size:20px;margin:0 0 6px;color:var(--mc-ink,#0F172A);">${esc(m.subject || "(Konusuz)")}</h2>
                <div style="font-size:12.5px;color:var(--mc-muted,#334155);line-height:1.6;">
                  <strong>Kimden:</strong> ${esc(fmtAddrLine(m.from))}
                  <button type="button" id="mcCopySenderBtn" class="btn btn-outline btn-sm" style="min-height:22px;padding:0 6px;font-size:10.5px;margin-left:4px;">Kopyala</button><br>
                  <strong>Kime:</strong> ${esc(fmtRecipients(m.to))}${Array.isArray(m.cc) && m.cc.length ? ` · <strong>Cc:</strong> ${esc(fmtRecipients(m.cc))}` : ""}
                </div>
                <div style="font-size:12px;color:var(--mc-muted,#334155);margin-top:3px;">${fmtMailDate(m.date, true)}</div>
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px;">
                  <span class="pill ${m.authResults?.spfPass ? "pill-won" : "pill-muted"}">SPF ${m.authResults?.spfPass ? "✓" : "?"}</span>
                  <span class="pill ${m.authResults?.dkimPass ? "pill-won" : "pill-muted"}">DKIM ${m.authResults?.dkimPass ? "✓" : "?"}</span>
                  <span class="pill ${m.authResults?.dmarcPass ? "pill-won" : "pill-muted"}">DMARC ${m.authResults?.dmarcPass ? "✓" : "?"}</span>
                  ${m.unsubscribe?.url ? `<a href="${esc(m.unsubscribe.url)}" target="_blank" rel="noopener" class="pill pill-warn">Abonelikten Çık ↗</a>` : ""}
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="mcReplyBtn">Yanıtla</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcReplyAllBtn">Tümünü</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcFwdBtn">İlet</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcMarkUnreadBtn">Okunmadı</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcStarBtn">${(state.messages.find((x) => msgKeyOf(x) === mKey)?.flagged) ? "★ Yıldızlı" : "☆ Yıldızla"}</button>
                ${/archive|arşiv|trash|çöp|deleted/i.test(m.folder || "")
                  ? `<button type="button" class="btn btn-outline btn-sm" id="mcArchiveBtn">Gelen Kutusuna</button>`
                  : `<button type="button" class="btn btn-outline btn-sm" id="mcArchiveBtn">Arşivle</button>`}
                ${/junk|spam|gereksiz/i.test(m.folder || "")
                  ? `<button type="button" class="btn btn-teal btn-sm" id="mcSpamBtn">Spam Değil</button>`
                  : `<button type="button" class="btn btn-outline btn-sm" id="mcSpamBtn">Spam</button>`}
                <button type="button" class="btn btn-danger btn-sm" id="mcDeleteBtn">${/trash|çöp|deleted|junk|spam|gereksiz/i.test(m.folder || "") ? "Kalıcı Sil" : "Sil"}</button>
                <select id="mcMoveSel" class="select" style="width:auto;min-height:34px;font-size:12px;">
                  <option value="">Klasöre Taşı...</option>
                  ${folders.filter((f) => f.path !== m.folder).map((f) => `<option value="${esc(f.role || f.path)}">${esc(folderTitle(f))}</option>`).join("")}
                  ${customFolders.filter((cf) => cf !== m.folder).map((cf) => `<option value="${esc(cf)}">${esc(cf)}</option>`).join("")}
                </select>
                <button type="button" class="btn btn-outline btn-sm" id="mcPinBtn">${pinnedSet.has(mKey) ? "Sabiti Kaldır" : "📌 Sabitle"}</button>
                <select id="mcSnoozeSel" class="select" style="width:auto;min-height:34px;font-size:12px;">
                  <option value="">⏰ Ertele...</option>
                  <option value="1h">1 Saat Sonra</option>
                  <option value="tomorrow">Yarın 09:00</option>
                  <option value="week">Gelecek Hafta</option>
                </select>
                <button type="button" class="btn btn-outline btn-sm" id="mcAiAnalyzeBtn">✨ AI Özet</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcBlockSenderBtn">Engelle</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcToCrmBtn">CRM'e Ekle</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcPrintBtn">Yazdır</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcHeadersBtn">Başlıklar</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcRawBtn">.eml</button>
              </div>
            </div>
            ${state.activeAnalysis ? `<div style="margin:12px 0;padding:12px;border-radius:10px;background:var(--mc-accent-soft,#EFF6FF);border:1px solid #93C5FD;color:var(--mc-ink,#0F172A);font-size:12.5px;">
              <strong>AI Analiz (${esc(state.activeAnalysis.category)} · Öncelik: ${esc(state.activeAnalysis.urgency)} · Ton: ${esc(state.activeAnalysis.sentiment)})</strong>
              <p style="margin:6px 0;">${esc(state.activeAnalysis.summary)}</p>
              <ul style="margin:4px 0 8px;padding-left:18px;">${state.activeAnalysis.actionItems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">${state.activeAnalysis.suggestedReplies.map((r, i) => `<button type="button" class="btn btn-outline btn-sm" data-mc-qrep="${i}">⚡ Hızlı Yanıt ${i + 1}</button>`).join("")}</div>
            </div>` : ""}
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin:10px 0;">
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${state.labels.map((l) => `<button type="button" class="tag-chip ${mTags.has(l.id) ? "active" : ""}" data-mc-msglbl="${esc(l.id)}" style="border-left:3px solid ${esc(l.color)};">${esc(l.label)}</button>`).join("")}
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-outline btn-sm" id="mcImgToggleBtn">${state.allowRemoteImages ? "Uzak Resimler: Açık" : "Uzak Resimleri Göster"}</button>
                <button type="button" class="btn btn-outline btn-sm" id="mcModeBtn">${state.viewMode === "html" ? "Düz Metin" : "HTML Görünüm"}</button>
              </div>
            </div>
            ${m.calendarEvent ? `<div style="margin:10px 0;padding:12px;border-radius:10px;background:#F0FDFA;border:1px solid #99F6E4;font-size:12.5px;">
              <strong>📅 Takvim Daveti: ${esc(m.calendarEvent.summary)}</strong>
              <div>${esc(m.calendarEvent.dtstart || "")} ${m.calendarEvent.location ? " · " + esc(m.calendarEvent.location) : ""}</div>
            </div>` : ""}
            <div id="mcBodyHost" style="padding:18px;border:1.5px solid var(--mc-border,#CBD5E1);border-radius:12px;background:${dark ? "#1E293B" : "#fff"};min-height:${(layout === "focus" || layout === "split" || state.fullscreenReader) ? "52dvh" : "300px"};"></div>
            ${Array.isArray(m.attachments) && m.attachments.length ? `<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              ${m.attachments.map((att, idx) => `<button type="button" class="btn btn-outline btn-sm" data-mc-att="${idx}">📎 ${esc(att.filename)} (${fmtSize(att.size)})</button>`).join("")}
              ${m.attachments.length > 1 ? `<button type="button" id="mcDownloadAllAttBtn" class="btn btn-teal btn-sm">↓ Tümünü İndir (${m.attachments.length})</button>` : ""}
            </div>` : ""}
            <form id="mcQuickReplyForm" style="margin-top:14px;padding:12px;border:1.5px solid var(--mc-border,#CBD5E1);border-radius:12px;background:var(--mc-surface-soft,#F8FAFC);display:grid;gap:8px;">
              <div style="font-size:12px;font-weight:700;color:var(--mc-ink,#0F172A);">Hızlı Yanıt → ${esc(fmtSender(m.from))}</div>
              <textarea id="mcQuickReplyText" class="textarea" style="min-height:76px;" placeholder="Yanıtınızı buraya yazın (kısa yanıt imzanız otomatik eklenir)...">${esc(state.quickReplyText || "")}</textarea>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <button type="button" id="mcQuickReplyFullBtn" class="btn btn-outline btn-sm">Tam Editörde Aç</button>
                <button type="submit" id="mcQuickReplySendBtn" class="btn btn-primary btn-sm">Hemen Gönder</button>
              </div>
            </form>
          `}
        </section>
      </div>
    `;
  }

  function renderFormsTab() {
    const subs = getSubmissions().filter((s) => !s.isArchived && s.status !== "spam" && s.email);
    return `<div class="card table-wrap">
      <table>
        <thead><tr><th>No</th><th>Gönderen</th><th>E-posta</th><th>Hizmet / Konu</th><th>Tarih</th><th>İşlem</th></tr></thead>
        <tbody>${subs.map((s) => `<tr>
          <td><code>${esc(s.referenceNumber || "-")}</code></td>
          <td><strong>${esc(s.fullName)}</strong></td>
          <td>${esc(s.email)}</td>
          <td>${esc(s.courseTitle || s.formType || "Genel")}</td>
          <td>${s.createdAt?.toDate ? s.createdAt.toDate().toLocaleString("tr-TR") : "-"}</td>
          <td style="display:flex;gap:6px;">
            <button type="button" class="btn btn-primary btn-sm" data-mc-replyform="${esc(s.id)}">Yanıtla</button>
            <button type="button" class="btn btn-outline btn-sm" data-mc-openform="${esc(s.id)}">CRM</button>
            <button type="button" class="btn btn-danger btn-sm" data-mc-delform="${esc(s.id)}">Sil</button>
          </td>
        </tr>`).join("") || `<tr><td colspan="6" class="empty-state">E-posta içeren form başvurusu yok.</td></tr>`}</tbody>
      </table>
    </div>`;
  }

  function renderDraftsTab() {
    return `<div style="display:grid;gap:16px;">
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3>Zamanlanmış E-postalar (${state.scheduled.length})</h3>
          <button type="button" class="btn btn-primary btn-sm" id="mcSchedNewBtn">+ Yeni Zamanlanmış</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Hesap</th><th>Alıcı</th><th>Konu</th><th>Planlanan Zaman</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>${state.scheduled.map((s) => `<tr>
            <td>${esc(s.accountEmail || s.accountId)}</td>
            <td>${esc(s.to)}</td>
            <td><strong>${esc(s.subject)}</strong></td>
            <td>${new Date(Number(s.scheduledAt || 0)).toLocaleString("tr-TR")}</td>
            <td><span class="pill ${s.status === "sent" ? "pill-won" : "pill-warn"}">${esc(s.status || "pending")}</span></td>
            <td style="display:flex;gap:6px;">
              <button type="button" class="btn btn-teal btn-sm" data-mc-sendnow="${esc(s.id)}">Şimdi Gönder</button>
              <button type="button" class="btn btn-danger btn-sm" data-mc-cancelsch="${esc(s.id)}">İptal</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="6" class="empty-state">Zamanlanmış ileti yok.</td></tr>`}</tbody>
        </table></div>
      </div>
      <div class="card card-pad">
        <h3 style="margin-bottom:10px;">Taslaklar (${state.drafts.length})</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>Alıcı</th><th>Konu</th><th>Güncelleme</th><th>İşlem</th></tr></thead>
          <tbody>${state.drafts.map((d) => `<tr>
            <td>${esc(d.to || "-")}</td>
            <td><strong>${esc(d.subject || "(Konusuz)")}</strong></td>
            <td>${fmtMailDate(d.updatedAtIso, true)}</td>
            <td style="display:flex;gap:6px;">
              <button type="button" class="btn btn-primary btn-sm" data-mc-opendraft="${esc(d.id)}">Düzenle</button>
              <button type="button" class="btn btn-danger btn-sm" data-mc-deldraft="${esc(d.id)}">Sil</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="4" class="empty-state">Kayıtlı taslak yok.</td></tr>`}</tbody>
        </table></div>
      </div>
    </div>`;
  }

  function renderContactsTab() {
    const q = state.contactSearch.toLocaleLowerCase("tr-TR");
    const list = state.contacts.filter((c) => {
      if (state.contactGroupFilter !== "all" && (c.group || "Genel") !== state.contactGroupFilter) return false;
      if (!q) return true;
      return `${c.name || ""} ${c.email || ""} ${c.company || ""} ${c.phone || ""}`.toLocaleLowerCase("tr-TR").includes(q);
    });
    return `<div style="display:grid;gap:14px;">
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <h3>Yeni Kişi Ekle</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <label class="btn btn-outline btn-sm" style="cursor:pointer;margin:0;">CSV İçe Aktar<input id="mcConImport" type="file" accept=".csv" style="display:none;" /></label>
            <button type="button" class="btn btn-outline btn-sm" id="mcConExport">CSV Dışa Aktar</button>
          </div>
        </div>
        <form id="mcConForm" class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
          <input id="mcConName" class="input" placeholder="Ad Soyad" />
          <input id="mcConEmail" type="email" class="input" required placeholder="E-posta *" />
          <input id="mcConPhone" class="input" placeholder="Telefon" />
          <input id="mcConComp" class="input" placeholder="Kurum" />
          <select id="mcConGrp" class="select">${CONTACT_GROUPS.map((g) => `<option value="${g}">${g}</option>`).join("")}</select>
          <button type="submit" class="btn btn-primary btn-sm">Kaydet</button>
        </form>
      </div>
      <div class="card card-pad">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
          <input id="mcConSearch" class="input" style="max-width:260px;" placeholder="Kişi ara..." value="${esc(state.contactSearch)}" />
          <button type="button" class="r-pill ${state.contactGroupFilter === "all" ? "active" : ""}" data-mc-cgrp="all">Tümü (${state.contacts.length})</button>
          ${CONTACT_GROUPS.map((g) => `<button type="button" class="r-pill ${state.contactGroupFilter === g ? "active" : ""}" data-mc-cgrp="${g}">${g}</button>`).join("")}
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Ad</th><th>E-posta</th><th>Telefon</th><th>Kurum</th><th>Grup</th><th>İşlem</th></tr></thead>
          <tbody id="mcConTbody">${list.map((c) => `<tr>
            <td><strong>${esc(c.name || "-")}</strong></td>
            <td>${esc(c.email)}</td>
            <td>${esc(c.phone || "-")}</td>
            <td>${esc(c.company || "-")}</td>
            <td><span class="pill pill-muted">${esc(c.group || "Genel")}</span></td>
            <td style="display:flex;gap:6px;">
              <button type="button" class="btn btn-primary btn-sm" data-mc-mailto="${esc(c.email)}">Yaz</button>
              <button type="button" class="btn btn-danger btn-sm" data-mc-delcon="${esc(c.id)}">Sil</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="6" class="empty-state">Kişi bulunamadı.</td></tr>`}</tbody>
        </table></div>
      </div>
    </div>`;
  }

  function renderTemplatesTab() {
    const all = [...BUILTIN_TEMPLATES, ...state.templates];
    return `<div style="display:grid;gap:14px;">
      <div class="card card-pad">
        <h3 style="margin-bottom:10px;">Yeni Şablon Oluştur</h3>
        <form id="mcTplForm" style="display:grid;gap:10px;">
          <div class="form-grid">
            <input id="mcTplName" class="input" required placeholder="Şablon adı *" />
            <input id="mcTplSubj" class="input" placeholder="Konu (değişken: {{isim}}, {{hizmet}}, {{tarih}})" />
          </div>
          <textarea id="mcTplBody" class="textarea" required placeholder="Şablon içeriği..."></textarea>
          <div><button type="submit" class="btn btn-primary btn-sm">Şablonu Kaydet</button></div>
        </form>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;">
        ${all.map((t) => `<div class="card card-pad">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${esc(t.name)}</strong>
            <span class="pill ${t.builtin ? "pill-muted" : "pill-teal"}">${t.builtin ? "Hazır" : "Özel"}</span>
          </div>
          <div style="font-size:12px;color:#334155;margin:6px 0;"><strong>Konu:</strong> ${esc(t.subject || "-")}</div>
          <p style="font-size:12.5px;white-space:pre-line;margin:0 0 10px;">${esc(t.body)}</p>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-primary btn-sm" data-mc-usetpl="${esc(t.id)}">Kullan</button>
            ${!t.builtin ? `<button type="button" class="btn btn-danger btn-sm" data-mc-deltpl="${esc(t.id)}">Sil</button>` : ""}
          </div>
        </div>`).join("")}
      </div>
    </div>`;
  }

  function renderRulesTab() {
    return `<div style="display:grid;gap:16px;">
      <div class="card card-pad">
        <h3 style="margin-bottom:10px;">Otomasyon Kuralı Ekle</h3>
        <form id="mcRuleForm" class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(145px,1fr));">
          <input id="mcRuleName" class="input" required placeholder="Kural adı" />
          <select id="mcRuleField" class="select"><option value="from">Gönderen</option><option value="to">Alıcı</option><option value="subject">Konu</option></select>
          <select id="mcRuleCond" class="select"><option value="contains">İçerir</option><option value="equals">Eşittir</option><option value="starts">Başlar</option></select>
          <input id="mcRuleVal" class="input" required placeholder="Kelime / adres" />
          <select id="mcRuleAct" class="select"><option value="label">Etiketle</option><option value="star">Yıldızla</option><option value="read">Okundu Yap</option><option value="move">Klasöre Taşı</option></select>
          <input id="mcRuleTarget" class="input" placeholder="Etiket / klasör" />
          <button type="submit" class="btn btn-primary btn-sm">Ekle</button>
        </form>
      </div>
      <div class="card table-wrap">
        <table>
          <thead><tr><th>Kural</th><th>Koşul</th><th>İşlem</th><th>Durum</th><th>Sil</th></tr></thead>
          <tbody>${state.rules.map((r) => `<tr>
            <td><strong>${esc(r.name)}</strong></td>
            <td>${esc(r.field)} ${esc(r.condition)} <code>${esc(r.value)}</code></td>
            <td>${esc(r.action)} ${esc(r.target || "")}</td>
            <td><span class="pill ${r.enabled !== false ? "pill-won" : "pill-muted"}">${r.enabled !== false ? "Aktif" : "Pasif"}</span></td>
            <td><button type="button" class="btn btn-danger btn-sm" data-mc-delrule="${esc(r.id)}">Sil</button></td>
          </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Henüz kural yok.</td></tr>`}</tbody>
        </table>
      </div>
      <div class="card card-pad">
        <h3 style="margin-bottom:8px;">🛡️ Spam Kalkanı / Engelli Gönderenler (${state.blocklist.length})</h3>
        <form id="mcBlockForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <input id="mcBlockPattern" class="input" style="max-width:340px;" required placeholder="ornek@spam.com veya @spamdomain.com" />
          <button type="submit" class="btn btn-danger btn-sm">Engelle</button>
        </form>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${state.blocklist.map((b) => `<span class="pill pill-danger">${esc(b.pattern)} <button type="button" data-mc-unblock="${esc(b.id)}" style="border:0;background:transparent;cursor:pointer;font-weight:700;">×</button></span>`).join("") || `<span style="font-size:12.5px;color:#334155;">Engellenen adres veya domain yok.</span>`}
        </div>
      </div>
    </div>`;
  }

  function renderForwardingTab() {
    return `<div style="display:grid;gap:14px;">
      <div class="card card-pad">
        <h3 style="margin-bottom:8px;">Otomatik E-posta Yönlendirme Kuralı Ekle</h3>
        <p style="font-size:12.5px;color:#334155;margin:0 0 12px;">Orijinal ileti posta kutusunda bırakılarak belirtilen adrese kopya yönlendirilir (canlı yürütme için Cloud Functions zamanlayıcı gerekir).</p>
        <form id="mcFwdForm" class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));align-items:center;">
          <select id="mcFwdAcc" class="select">${state.accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.email)}</option>`).join("")}</select>
          <input id="mcFwdTo" type="email" class="input" required placeholder="hedef@domain.com" />
          <label style="display:flex;gap:6px;align-items:center;font-size:12.5px;"><input id="mcFwdAtt" type="checkbox" checked /> Ekleri dahil et</label>
          <button type="submit" class="btn btn-primary btn-sm">Kural Ekle</button>
        </form>
      </div>
      <div class="card table-wrap">
        <table>
          <thead><tr><th>Kaynak Hesap</th><th>Hedef Adres</th><th>Ekler</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>${state.forwardingRules.map((r) => `<tr>
            <td><strong>${esc(r.sourceEmail || r.accountId)}</strong></td>
            <td>${esc(r.forwardTo)}</td>
            <td>${r.includeAttachments ? "Dahil" : "Hariç"}</td>
            <td><span class="pill ${r.enabled !== false ? "pill-won" : "pill-muted"}">${r.enabled !== false ? "Aktif" : "Pasif"}</span></td>
            <td style="display:flex;gap:6px;">
              <button type="button" class="btn btn-outline btn-sm" data-mc-togfwd="${esc(r.id)}">${r.enabled !== false ? "Durdur" : "Aç"}</button>
              <button type="button" class="btn btn-danger btn-sm" data-mc-delfwd="${esc(r.id)}">Sil</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Yönlendirme kuralı tanımlı değil.</td></tr>`}</tbody>
        </table>
      </div>
    </div>`;
  }

  function renderArchiveTab() {
    return `<div style="display:grid;gap:14px;">
      <div class="kpi-grid">
        ${state.accounts.map((a) => {
          const used = Number(a.summary?.usedMb || 0);
          const lim = Number(a.quotaLimitMb || 1024);
          const pct = Math.min(100, Math.round((used / Math.max(1, lim)) * 100));
          return `<div class="card kpi">
            <div class="kpi-label">${esc(a.email)}</div>
            <div class="kpi-val">${used} / ${lim} MB</div>
            <div class="bar-track" style="margin-top:8px;"><div class="bar-fill ${pct > 80 ? "" : "teal"}" style="width:${pct}%;"></div></div>
            <div class="kpi-sub">%${pct} kullanım</div>
          </div>`;
        }).join("")}
      </div>
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
          <h3>Akıllı Arşiv Yöneticisi (${state.archiveItems.length} ileti)</h3>
          <button type="button" class="btn btn-primary btn-sm" id="mcRunArchiveBtn">365 Günden Eskileri Arşivle</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Hesap</th><th>Gönderen</th><th>Konu</th><th>Arşiv Tarihi</th><th>Boyut</th><th>İşlem</th></tr></thead>
          <tbody>${state.archiveItems.map((a) => `<tr>
            <td>${esc(a.accountEmail || a.accountId)}</td>
            <td>${esc(a.from || "-")}</td>
            <td><strong>${esc(a.subject || "-")}</strong></td>
            <td>${fmtMailDate(a.archivedAtIso, true)}</td>
            <td>${fmtSize(a.size)}</td>
            <td><button type="button" class="btn btn-danger btn-sm" data-mc-delarchive="${esc(a.id)}">Sil</button></td>
          </tr>`).join("") || `<tr><td colspan="6" class="empty-state">Arşivlenmiş ileti yok.</td></tr>`}</tbody>
        </table></div>
      </div>
    </div>`;
  }

  function renderTrackingTab() {
    const quotes = unansweredQuotesList();
    return `<div style="display:grid;gap:16px;">
      <div class="card card-pad">
        <h3 style="margin-bottom:10px;">Cevapsız Talepler &amp; Teklif Takibi (${quotes.length})</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>Ad Soyad</th><th>E-posta</th><th>Konu / Hizmet</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>${quotes.map((s) => `<tr>
            <td><strong>${esc(s.fullName)}</strong></td>
            <td>${esc(s.email || "-")}</td>
            <td>${esc(s.courseTitle || s.formType || "-")}</td>
            <td><span class="pill pill-warn">${esc(s.status || "new")}</span></td>
            <td><button type="button" class="btn btn-primary btn-sm" data-mc-followup="${esc(s.id)}">Takip Taslağı Aç</button></td>
          </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Yanıt bekleyen teklif/talep yok.</td></tr>`}</tbody>
        </table></div>
      </div>
      <div class="card card-pad">
        <h3 style="margin-bottom:10px;">Okundu Bilgisi Takip Kayıtları (${state.tracking.length})</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>Gönderen</th><th>Alıcılar</th><th>Konu</th><th>Açılma</th><th>Gönderim</th></tr></thead>
          <tbody>${state.tracking.map((t) => `<tr>
            <td>${esc(t.accountEmail || "-")}</td>
            <td>${esc((t.recipients || []).join(", "))}</td>
            <td><strong>${esc(t.subject || "-")}</strong></td>
            <td><span class="pill ${t.openCount > 0 ? "pill-won" : "pill-muted"}">${t.openCount || 0} kez</span></td>
            <td>${fmtMailDate(t.sentAtIso, true)}</td>
          </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Henüz okundu takipli gönderim yok.</td></tr>`}</tbody>
        </table></div>
      </div>
    </div>`;
  }

  function renderAiTab() {
    const subs = getSubmissions().filter((s) => !s.isArchived && s.status !== "spam");
    const pending = unansweredQuotesList().length;
    return `<div style="display:grid;gap:16px;">
      <div class="kpi-grid">
        <div class="card kpi"><div class="kpi-label">Aktif Form / İleti</div><div class="kpi-val">${subs.length}</div></div>
        <div class="card kpi"><div class="kpi-label">Yanıt Bekleyen</div><div class="kpi-val" style="color:#D97706;">${pending}</div></div>
        <div class="card kpi"><div class="kpi-label">Canlı Mail Okunmamış</div><div class="kpi-val">${totalUnseenAll()}</div></div>
        <div class="card kpi"><div class="kpi-label">Kurumsal Profil</div><div class="kpi-val">${state.aiProfiles.length}</div></div>
      </div>
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
          <h3>Akıllı Özet &amp; Günlük Yönetici Raporu</h3>
          <button type="button" class="btn btn-primary btn-sm" id="mcGenReportBtn">Rapor Üret</button>
        </div>
        ${state.aiReport ? `<pre style="margin:0;padding:12px;border-radius:10px;background:#EFF6FF;border:1px solid #BFDBFE;white-space:pre-wrap;font-family:inherit;font-size:13px;">${esc(state.aiReport)}</pre>` : `<p style="font-size:13px;color:#334155;margin:0;">Açık talepler, takip bekleyen teklifler ve posta hesaplarının anlık özet raporunu üretmek için tıklayın.</p>`}
      </div>
      <div class="card card-pad">
        <h3 style="margin-bottom:10px;">AI Sağlayıcı &amp; Model Tercihi</h3>
        <form id="mcAiPrefForm" class="form-grid">
          <div class="field"><label>Sağlayıcı</label>
            <select id="mcAiProv" class="select">
              <option value="auto" ${state.prefs.aiProvider === "auto" ? "selected" : ""}>Otomatik En İyi (OpenAI → Gemini → Claude)</option>
              <option value="openai" ${state.prefs.aiProvider === "openai" ? "selected" : ""}>OpenAI (GPT-4o / GPT-4o-mini)</option>
              <option value="gemini" ${state.prefs.aiProvider === "gemini" ? "selected" : ""}>Google Gemini (2.5 Flash)</option>
              <option value="claude" ${state.prefs.aiProvider === "claude" ? "selected" : ""}>Anthropic Claude</option>
            </select>
          </div>
          <div class="field"><label>Model</label><input id="mcAiModel" class="input" value="${esc(state.prefs.aiModel || "gpt-4o-mini")}" /></div>
          <div class="field" style="grid-column:1/-1;"><button type="submit" class="btn btn-primary btn-sm">Tercihi Kaydet</button> <span style="font-size:12px;color:#334155;margin-left:8px;">API anahtarları güvenlik nedeniyle tarayıcıda tutulmaz; Cloud Functions Secret Manager üzerinde tanımlanır.</span></div>
        </form>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px;">
        ${state.aiProfiles.map((p) => `<div class="card card-pad">
          <strong style="font-size:15px;">${esc(p.name)}</strong>
          <div style="font-size:12px;color:#1D4ED8;margin:4px 0;">${esc(p.focus)}</div>
          <p style="font-size:12.5px;color:#475569;margin:6px 0;"><strong>Kurallar:</strong> ${esc(p.rules)}</p>
          <p style="font-size:12.5px;color:#475569;margin:0;"><strong>Kapsam:</strong> ${esc(p.approvedCatalog)}</p>
        </div>`).join("")}
      </div>
    </div>`;
  }

  function renderAutomationTab() {
    return `<div style="display:grid;gap:16px;">
      <div class="card card-pad" style="display:grid;gap:12px;max-width:780px;">
        <h3>Otomasyon &amp; Telegram Bildirim Ayarları</h3>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;"><input id="mcAutoDigest" type="checkbox" ${state.prefs.dailyDigest ? "checked" : ""} /> Günlük özet yönetici raporu</label>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;"><input id="mcAutoUrgent" type="checkbox" ${state.prefs.urgentTelegram ? "checked" : ""} /> Acil e-postalarda anlık Telegram uyarısı</label>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;"><input id="mcAutoFollow" type="checkbox" ${state.prefs.followUpReminder ? "checked" : ""} /> Cevapsız teklif takip hatırlatması</label>
        <div class="field"><label>Telegram Bot / Kanal (@handle)</label><input id="mcTgHandle" class="input" value="${esc(state.prefs.telegramBotHandle || "")}" placeholder="@onurozbay_mail_bot" /></div>
        <div><button type="button" id="mcSaveAutoBtn" class="btn btn-primary btn-sm">Ayarları Kaydet</button></div>
      </div>
      <div class="card card-pad" style="max-width:780px;">
        <h3 style="margin-bottom:8px;">MCP &amp; Güvenlik Durumu</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#475569;line-height:1.8;">
          <li><strong>Parola Kasası:</strong> <code>mailVault</code> ve <code>secrets</code> Firestore'da istemciye tamamen kapalıdır (yalnızca Cloud Functions Admin SDK erişir).</li>
          <li><strong>Uzak Görsel / Takip Pikseli Kalkanı:</strong> Varsayılan olarak açık (ileti bazında izin verilir).</li>
          <li><strong>SPF / DKIM / DMARC Kontrolü:</strong> Okuma ekranında otomatik doğrulama rozetleri.</li>
          <li><strong>Geri Alınabilir Gönderim (Undo Send):</strong> ${state.prefs.undoSendSeconds || 0} sn gecikme aktif.</li>
          <li><strong>Ortak Canlı Servis (<code>onovaakademiMail</code>):</strong> ${state.backendStatus === "online" ? "Çevrimiçi ✓ (her iki site paralel)" : "Bağlantı bekleniyor"}</li>
        </ul>
      </div>
    </div>`;
  }

  function renderSettingsTab() {
    if (!canManage()) return `<div class="card card-pad">Bu bölüm yalnızca yetkili yöneticiler içindir.</div>`;
    const acc = state.accounts.find((a) => a.id === state.editingAccountId) || state.accounts[0];
    return `
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
        ${state.accounts.map((a) => `<button type="button" class="r-pill ${!state.showAddAccount && acc?.id === a.id ? "active" : ""}" data-mc-editacc="${esc(a.id)}">${esc(a.email)} ${a.hasCredentials ? "✓" : "○"}</button>`).join("")}
        <button type="button" class="btn btn-teal btn-sm" id="mcShowAddAccBtn">+ Yeni Posta Hesabı</button>
      </div>
      <div class="card card-pad" style="margin-bottom:14px;display:flex;flex-wrap:wrap;gap:16px;align-items:center;">
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;">Tema:
          <select id="mcPrefTheme" class="select" style="width:auto;min-height:34px;">
            <option value="light" ${state.prefs.theme === "light" ? "selected" : ""}>Açık (Light)</option>
            <option value="dark" ${state.prefs.theme === "dark" ? "selected" : ""}>Koyu (Dark)</option>
          </select>
        </label>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;">Gönderimi Geri Al Süresi:
          <select id="mcPrefUndo" class="select" style="width:auto;min-height:34px;">
            ${[0, 5, 8, 15, 30].map((s) => `<option value="${s}" ${Number(state.prefs.undoSendSeconds) === s ? "selected" : ""}>${s === 0 ? "Kapalı" : `${s} saniye`}</option>`).join("")}
          </select>
        </label>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;"><input id="mcPrefPoll" type="checkbox" ${state.prefs.autoPoll ? "checked" : ""} /> 60 sn otomatik kontrol</label>
      </div>

      ${state.showAddAccount ? `
        <div class="card card-pad" style="max-width:820px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3>Yeni Posta Hesabı Ekle</h3>
            <button type="button" id="mcCancelAddAccBtn" class="btn btn-outline btn-sm">İptal</button>
          </div>
          <form id="mcNewAccForm" class="form-grid">
            <div class="field"><label>E-posta *</label><input id="mcNaEmail" type="email" class="input" required placeholder="info@domain.com.tr" /></div>
            <div class="field"><label>Görünen Ad</label><input id="mcNaName" class="input" placeholder="Kurumsal Hesap" /></div>
            <div class="field"><label>Departman</label><input id="mcNaDept" class="input" placeholder="İletişim" /></div>
            <div class="field"><label>Etiket Rengi</label><input id="mcNaColor" type="color" class="input" value="#1D4ED8" style="padding:3px;" /></div>
            <div class="field"><label>IMAP Sunucu</label><input id="mcNaImapHost" class="input" value="mail.kurumsaleposta.com" /></div>
            <div class="field"><label>IMAP Port</label><input id="mcNaImapPort" type="number" class="input" value="993" /></div>
            <div class="field"><label>SMTP Sunucu</label><input id="mcNaSmtpHost" class="input" value="mail.kurumsaleposta.com" /></div>
            <div class="field"><label>SMTP Port</label><input id="mcNaSmtpPort" type="number" class="input" value="465" /></div>
            <div class="field"><label>Kota (MB)</label><input id="mcNaQuota" type="number" class="input" value="1024" /></div>
            <div class="field" style="grid-column:1/-1;display:flex;gap:8px;">
              <button type="submit" class="btn btn-primary btn-sm">Hesap Meta Kaydını Ekle</button>
            </div>
          </form>
        </div>
      ` : acc ? `
        <div class="card card-pad" style="max-width:860px;display:grid;gap:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-bottom:1px solid #E2E8F0;padding-bottom:12px;">
            <div>
              <strong style="font-size:15px;">${esc(acc.email)}</strong>
              <div style="font-size:12px;color:#334155;">IMAP: ${esc(acc.imapHost)}:${acc.imapPort} • SMTP: ${esc(acc.smtpHost)}:${acc.smtpPort}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" id="mcTestCredsBtn" class="btn btn-teal btn-sm">Bağlantıyı Test Et</button>
              ${!acc.isDefault && acc.id !== "info" && acc.id !== "onurozbay" ? `<button type="button" id="mcRemoveAccBtn" class="btn btn-danger btn-sm">Kaldır</button>` : ""}
            </div>
          </div>
          <form id="mcAccSetForm" class="form-grid">
            <div class="field"><label>Görünen Ad</label><input id="mcAsName" class="input" value="${esc(acc.displayName)}" /></div>
            <div class="field"><label>Departman</label><input id="mcAsDept" class="input" value="${esc(acc.department || "")}" /></div>
            <div class="field"><label>Reply-To</label><input id="mcAsReplyTo" class="input" value="${esc(acc.defaultReplyTo || "")}" /></div>
            <div class="field"><label>Renk</label><input id="mcAsColor" type="color" class="input" value="${esc(acc.color || "#1D4ED8")}" style="padding:3px;" /></div>
            <div class="field" style="grid-column:1/-1;"><label style="display:flex;gap:6px;align-items:center;"><input id="mcAsSigOn" type="checkbox" ${acc.signatureEnabled !== false ? "checked" : ""} /> Otomatik imza aktif</label></div>
            <div class="field" style="grid-column:1/-1;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
                <label style="margin:0;">Kurumsal İmza (Düz Metin — Yeni İleti)</label>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm" data-sig-preset="onur">Onur Özbay</button>
                  <button type="button" class="btn btn-outline btn-sm" data-sig-preset="onova">ONOVA Akademi</button>
                </div>
              </div>
              <textarea id="mcAsSig" class="textarea">${esc(acc.signatureText || "")}</textarea>
            </div>
            <div class="field" style="grid-column:1/-1;"><label>Kurumsal İmza (HTML — Gmail / Outlook uyumlu)</label><textarea id="mcAsSigHtml" class="textarea">${esc(acc.signatureHtml || "")}</textarea>
              <div style="display:flex;gap:6px;margin-top:6px;">
                <button type="button" id="mcSigCopyRich" class="btn btn-outline btn-sm">Görsel İmzayı Kopyala</button>
                <button type="button" id="mcSigCopyHtml" class="btn btn-outline btn-sm">HTML Kopyala</button>
                <button type="button" id="mcSigDownloadHtml" class="btn btn-outline btn-sm">İndir (.html)</button>
                <button type="button" id="mcSigDarkToggle" class="btn btn-outline btn-sm">Koyu Zemin Testi</button>
              </div>
              <div id="mcSigPreview" style="margin-top:8px;padding:12px;border:1px dashed #CBD5E1;border-radius:10px;background:#fff;overflow-x:auto;"></div>
            </div>
            <div class="field" style="grid-column:1/-1;"><label>Kısa Yanıt İmzası (Re: / Fwd: — Düz Metin)</label><textarea id="mcAsSigReply" class="textarea" style="min-height:60px;">${esc(acc.signatureReplyText || "")}</textarea></div>
            <div class="field" style="grid-column:1/-1;"><label>Kısa Yanıt İmzası (HTML)</label><textarea id="mcAsSigReplyHtml" class="textarea" style="min-height:70px;">${esc(acc.signatureReplyHtml || "")}</textarea></div>
            <div class="field" style="grid-column:1/-1;"><label style="display:flex;gap:6px;align-items:center;"><input id="mcAsAutoOn" type="checkbox" ${acc.autoReplyEnabled ? "checked" : ""} /> Otomatik Yanıtlayıcı Aktif</label></div>
            <div class="field" style="grid-column:1/-1;"><label>Otomatik Yanıt Konusu</label><input id="mcAsAutoSubj" class="input" value="${esc(acc.autoReplySubject || "")}" /></div>
            <div class="field" style="grid-column:1/-1;"><label>Otomatik Yanıt Metni</label><textarea id="mcAsAutoBody" class="textarea">${esc(acc.autoReplyBody || "")}</textarea></div>
            <div class="field" style="grid-column:1/-1;"><button type="submit" class="btn btn-primary btn-sm">Ayarları Kaydet</button></div>
          </form>
          <form id="mcAccPwForm" class="form-grid" style="border-top:1px solid #E2E8F0;padding-top:14px;">
            <div class="field"><label>IMAP Sunucu</label><input id="mcAsImapHost" class="input" value="${esc(acc.imapHost || "mail.kurumsaleposta.com")}" /></div>
            <div class="field"><label>IMAP Port</label><input id="mcAsImapPort" type="number" class="input" value="${esc(acc.imapPort || 993)}" /></div>
            <div class="field"><label>SMTP Sunucu</label><input id="mcAsSmtpHost" class="input" value="${esc(acc.smtpHost || "mail.kurumsaleposta.com")}" /></div>
            <div class="field"><label>SMTP Port</label><input id="mcAsSmtpPort" type="number" class="input" value="${esc(acc.smtpPort || 465)}" /></div>
            <div class="field" style="grid-column:1/-1;"><label>Posta Parolası (AES-256-GCM şifreli kasaya kaydedilir — önce IMAP+SMTP doğrulanır)</label><input id="mcAsPw" type="password" class="input" placeholder="Yeni posta parolası" required /></div>
            <div class="field" style="grid-column:1/-1;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button type="submit" class="btn btn-navy btn-sm">Doğrula &amp; Kasaya Kaydet</button>
              <span style="font-size:12px;color:#334155;">Parola yalnızca Cloud Functions Secret Manager anahtarıyla şifrelenerek <code>mailVault</code> içine yazılır.</span>
            </div>
          </form>
        </div>` : ""}
    `;
  }

  function ensureMailStyles() {
    if (document.getElementById("mc-styles")) return;
    const styleEl = document.createElement("style");
    styleEl.id = "mc-styles";
    styleEl.textContent = `
      .mc-shell { --mc-surface:#FFFFFF; --mc-surface-soft:#F8FAFC; --mc-border:#CBD5E1; --mc-ink:#0F172A; --mc-muted:#334155; --mc-accent-soft:#EFF6FF; }
      .mc-shell.mc-dark { --mc-surface:#0F172A; --mc-surface-soft:#1E293B; --mc-border:#475569; --mc-ink:#F8FAFC; --mc-muted:#CBD5E1; --mc-accent-soft:#172554; background:#020617; color:#F1F5F9; padding:16px; border-radius:16px; }
      .mc-shell.mc-dark .card { background:#0F172A; border-color:#475569; color:#F1F5F9; }
      .mc-shell.mc-dark .input, .mc-shell.mc-dark .select, .mc-shell.mc-dark .textarea { background:#020617; border-color:#475569; color:#F8FAFC; }
      .mc-shell.mc-dark .inbox-item { background:#0F172A; border-color:#334155; color:#F1F5F9; }
      .mc-shell.mc-dark .inbox-item.active { background:#1E3A8A; border-left:4px solid #60A5FA; }
      .mc-shell.mc-dark .inbox-item.unread { background:#172554; }
      .mc-shell.mc-dark .btn-outline { background:#1E293B; color:#F8FAFC; border-color:#475569; }
      .mc-shell.mc-dark th { background:#1E293B; color:#F8FAFC; border-color:#475569; }
      .mc-shell.mc-dark td { color:#F1F5F9; border-color:#334155; }
      .mc-grid { display:grid; gap:14px; align-items:start; }
      .mc-grid.layout-3col { grid-template-columns:220px 350px 1fr; }
      .mc-grid.layout-3col.no-folders { grid-template-columns:360px 1fr; }
      .mc-grid.no-folders .mc-pane-folders { display:none !important; }
      .mc-grid.layout-split { grid-template-columns:220px 1fr; grid-template-areas:"folders list" "reader reader"; }
      .mc-grid.layout-split.no-folders { grid-template-columns:1fr; grid-template-areas:"list" "reader"; }
      .mc-grid.layout-split .mc-pane-folders { grid-area:folders; }
      .mc-grid.layout-split .mc-pane-list { grid-area:list; }
      .mc-grid.layout-split .mc-pane-reader { grid-area:reader; }
      .mc-grid.layout-focus { grid-template-columns:1fr; }
      .mc-grid.layout-focus .mc-pane-folders, .mc-grid.layout-focus .mc-pane-list { display:none !important; }
      .mc-list-scroll { max-height:66dvh; overflow-y:auto; }
      .mc-grid.layout-split .mc-list-scroll { max-height:34dvh; }
      .mc-pane-reader { min-height:480px; }
      .mc-reader-fullscreen { position:fixed !important; inset:12px !important; z-index:90 !important; overflow-y:auto !important; margin:0 !important; border-radius:16px !important; box-shadow:0 24px 64px -16px rgba(2,6,23,.55) !important; background:var(--mc-surface,#fff) !important; }
      .mc-skel { height:56px; border-radius:10px; background:linear-gradient(90deg,var(--mc-surface-soft) 25%,var(--mc-border) 50%,var(--mc-surface-soft) 75%); background-size:200% 100%; animation:mcPulse 1.3s ease-in-out infinite; opacity:.45; }
      @keyframes mcPulse { 0%{background-position:200% 0;} 100%{background-position:-200% 0;} }
      @media (max-width: 1220px) { .mc-grid, .mc-grid.layout-3col, .mc-grid.layout-3col.no-folders, .mc-grid.layout-split { grid-template-columns: 1fr !important; grid-template-areas: none !important; } .mc-grid.layout-split .mc-pane-folders, .mc-grid.layout-split .mc-pane-list, .mc-grid.layout-split .mc-pane-reader { grid-area: auto !important; } }
    `;
    document.head.appendChild(styleEl);
  }

  function render() {
    if (!containerEl) return;
    ensureMailStyles();
    bindGlobalShortcuts();
    const dark = state.prefs.theme === "dark";
    const tabs = [
      ["mailbox", "Posta Kutusu"],
      ["forms", `Formlar (${formsCount()})`],
      ["drafts", `Zamanlı & Taslak (${state.scheduled.length + state.drafts.length})`],
      ["contacts", `Kişiler (${state.contacts.length})`],
      ["templates", "Şablonlar"],
      ["rules", `Kurallar & Spam (${state.rules.length + state.blocklist.length})`],
      ["forwarding", `Yönlendirme (${state.forwardingRules.length})`],
      ["archive", "Kota & Arşiv"],
      ["tracking", `Takip (${unansweredQuotesList().length})`],
      ["ai", "Akıllı Rapor"],
      ["automation", "Otomasyon & MCP"],
      ["settings", "Hesaplar & İmzalar"],
    ];

    containerEl.innerHTML = `
      <div class="mc-shell ${dark ? "mc-dark" : ""}">
        <div class="page-head">
          <div>
            <h1>Onur Özbay &amp; ONOVA E-posta Merkezi</h1>
            <p>info@onurozbay.com.tr &amp; info@onovaakademi.com.tr — tam özellikli çoklu hesap, şablon, kural, spam kalkanı, zamanlama, arşiv ve AI destekli posta çalışma alanı.</p>
          </div>
          <div class="head-actions">
            <button type="button" id="mcPaletteBtn" class="btn btn-outline btn-sm">⌘ Komut (Ctrl+K)</button>
            <button type="button" id="mcThemeBtn" class="btn btn-outline btn-sm">${dark ? "☀ Açık Tema" : "🌙 Koyu Tema"}</button>
            <button type="button" id="mcComposeTopBtn" class="btn btn-primary btn-sm">+ Yeni E-posta</button>
            <button type="button" id="mcRefreshBtn" class="btn btn-outline btn-sm">↻ Yenile</button>
          </div>
        </div>

        ${state.pendingSend ? `<div class="card card-pad" style="margin-bottom:12px;background:#0F172A;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <span>E-posta gönderiliyor (<strong id="mcUndoCountdown">${state.pendingSend.remaining}</strong> sn)...</span>
          <button type="button" id="mcUndoSendBtn" class="btn btn-teal btn-sm">Geri Al</button>
        </div>` : ""}

        ${renderBackendBanner()}

        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">
          ${tabs.map(([k, l]) => `<button type="button" class="r-pill ${state.wsTab === k ? "active" : ""}" data-mc-tab="${k}">${l}</button>`).join("")}
        </div>

        ${state.wsTab === "mailbox" ? renderMailboxBody() :
          state.wsTab === "forms" ? renderFormsTab() :
          state.wsTab === "drafts" ? renderDraftsTab() :
          state.wsTab === "contacts" ? renderContactsTab() :
          state.wsTab === "templates" ? renderTemplatesTab() :
          state.wsTab === "rules" ? renderRulesTab() :
          state.wsTab === "forwarding" ? renderForwardingTab() :
          state.wsTab === "archive" ? renderArchiveTab() :
          state.wsTab === "tracking" ? renderTrackingTab() :
          state.wsTab === "ai" ? renderAiTab() :
          state.wsTab === "automation" ? renderAutomationTab() : renderSettingsTab()}
      </div>
    `;

    bindEvents();
    if (state.wsTab === "mailbox" && state.activeMessage) {
      renderShadowBody(containerEl.querySelector("#mcBodyHost"), state.activeMessage, state.viewMode, state.allowRemoteImages, dark, state.prefs.fontScale || 100);
    }
  }

  function bindEvents() {
    containerEl.querySelector("#mcPaletteBtn")?.addEventListener("click", openCommandPalette);
    containerEl.querySelector("#mcEmptyPaletteBtn")?.addEventListener("click", openCommandPalette);
    containerEl.querySelector("#mcShortcutsBtn")?.addEventListener("click", showShortcutsModal);
    containerEl.querySelector("#mcToggleFoldersBtn")?.addEventListener("click", () => {
      if (state.prefs.layout === "focus") { state.prefs.layout = "3col"; state.prefs.hideFolders = false; }
      else state.prefs.hideFolders = !state.prefs.hideFolders;
      savePrefs();
      render();
    });
    containerEl.querySelectorAll("[data-mc-layout]").forEach((b) => b.onclick = () => {
      state.prefs.layout = b.dataset.mcLayout;
      if (state.prefs.layout === "3col" || state.prefs.layout === "split") state.fullscreenReader = false;
      savePrefs();
      render();
    });
    containerEl.querySelector("#mcSortSel")?.addEventListener("change", (e) => { state.sortBy = e.target.value; render(); });
    containerEl.querySelector("#mcPagePrevBtn")?.addEventListener("click", () => { if (state.page > 1) { state.page -= 1; loadMessages(); } });
    containerEl.querySelector("#mcPageNextBtn")?.addEventListener("click", () => { if (state.page < state.totalPages) { state.page += 1; loadMessages(); } });
    containerEl.querySelector("#mcBackToListBtn")?.addEventListener("click", () => {
      state.fullscreenReader = false;
      if (state.prefs.layout === "focus") { state.prefs.layout = "3col"; savePrefs(); }
      render();
    });
    containerEl.querySelector("#mcPrevMsgBtn")?.addEventListener("click", () => stepMessage(-1));
    containerEl.querySelector("#mcNextMsgBtn")?.addEventListener("click", () => stepMessage(1));
    containerEl.querySelector("#mcZoomOutBtn")?.addEventListener("click", () => {
      state.prefs.fontScale = Math.max(85, Number(state.prefs.fontScale || 100) - 10);
      savePrefs();
      renderShadowBody(containerEl.querySelector("#mcBodyHost"), state.activeMessage, state.viewMode, state.allowRemoteImages, state.prefs.theme === "dark", state.prefs.fontScale);
      const lbl = containerEl.querySelector("#mcZoomOutBtn")?.nextElementSibling;
      if (lbl) lbl.textContent = `${state.prefs.fontScale}%`;
    });
    containerEl.querySelector("#mcZoomInBtn")?.addEventListener("click", () => {
      state.prefs.fontScale = Math.min(150, Number(state.prefs.fontScale || 100) + 10);
      savePrefs();
      renderShadowBody(containerEl.querySelector("#mcBodyHost"), state.activeMessage, state.viewMode, state.allowRemoteImages, state.prefs.theme === "dark", state.prefs.fontScale);
      const lbl = containerEl.querySelector("#mcZoomOutBtn")?.nextElementSibling;
      if (lbl) lbl.textContent = `${state.prefs.fontScale}%`;
    });
    containerEl.querySelector("#mcExpandReaderBtn")?.addEventListener("click", () => {
      state.prefs.layout = state.prefs.layout === "focus" ? "3col" : "focus";
      savePrefs();
      render();
    });
    containerEl.querySelector("#mcFullscreenReaderBtn")?.addEventListener("click", () => {
      state.fullscreenReader = !state.fullscreenReader;
      render();
    });
    containerEl.querySelector("#mcCopySenderBtn")?.addEventListener("click", async () => {
      const addr = fmtSenderEmail(state.activeMessage?.from);
      if (!addr) return;
      try { await navigator.clipboard.writeText(addr); toast(`Kopyalandı: ${addr}`); } catch { toast("Kopyalama başarısız.", true); }
    });
    containerEl.querySelector("#mcDownloadAllAttBtn")?.addEventListener("click", async () => {
      const mNow = state.activeMessage;
      if (!mNow?.attachments?.length) return;
      toast(`${mNow.attachments.length} ek dosya indiriliyor...`);
      for (let i = 0; i < mNow.attachments.length; i++) {
        try {
          const file = await call("downloadAttachment", { accountId: mNow.accountId, folder: mNow.folder, uid: mNow.uid, attachmentIndex: i });
          downloadBase64(file.filename, file.contentType, file.contentBase64);
        } catch (err) { toast(err.message, true); }
      }
    });
    containerEl.querySelector("#mcQuickReplyText")?.addEventListener("input", (e) => { state.quickReplyText = e.target.value; });
    containerEl.querySelector("#mcQuickReplyFullBtn")?.addEventListener("click", () => {
      const mNow = state.activeMessage;
      if (!mNow) return;
      openCompose({ mode: "reply", message: mNow, accountId: mNow.accountId, bodyOverride: state.quickReplyText });
    });
    containerEl.querySelector("#mcQuickReplyForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const mNow = state.activeMessage;
      const bodyTxt = (containerEl.querySelector("#mcQuickReplyText")?.value || "").trim();
      if (!mNow || !bodyTxt) return toast("Lütfen yanıt metni yazın.", true);
      const acc = state.accounts.find((a) => a.id === mNow.accountId) || state.accounts[0];
      const seed = buildComposeSeed({ mode: "reply", message: mNow, accountEmail: acc?.email || "", bodyOverride: bodyTxt });
      const sigTxt = acc?.signatureEnabled !== false ? (acc?.signatureReplyText || acc?.signatureText || "") : "";
      const sigHtml = acc?.signatureEnabled !== false ? (acc?.signatureReplyHtml || esc(sigTxt).replace(/\n/g, "<br>")) : "";
      state.quickReplyText = "";
      queueSendWithUndo({
        accountId: acc.id,
        to: seed.to,
        cc: "",
        bcc: "",
        subject: seed.subject,
        priority: "normal",
        requestReadReceipt: false,
        text: `${seed.body}${sigTxt ? `\n\n${sigTxt}` : ""}`,
        html: `${esc(seed.body).replace(/\n/g, "<br>")}${sigHtml ? `<br><br>${sanitizeRichHtml(sigHtml, { blockRemote: false }).html}` : ""}`,
        inReplyTo: seed.inReplyTo,
        references: seed.references,
        attachments: [],
        accountEmail: acc.email,
      }, acc.email);
    });
    containerEl.querySelector("#mcThemeBtn")?.addEventListener("click", () => {
      state.prefs.theme = state.prefs.theme === "dark" ? "light" : "dark";
      savePrefs();
      render();
    });
    containerEl.querySelector("#mcComposeTopBtn")?.addEventListener("click", () => openCompose({}));
    containerEl.querySelector("#mcSideComposeBtn")?.addEventListener("click", () => openCompose({}));
    containerEl.querySelector("#mcEmptyComposeBtn")?.addEventListener("click", () => openCompose({}));
    containerEl.querySelector("#mcSchedNewBtn")?.addEventListener("click", () => openCompose({}));
    containerEl.querySelector("#mcUndoSendBtn")?.addEventListener("click", cancelPendingSend);
    containerEl.querySelector("#mcRetryBackendBtn")?.addEventListener("click", async () => {
      state.backendStatus = "checking";
      await loadAccounts({ withCounts: true });
      if (state.backendStatus === "online") await loadMessages({ includeFolders: true });
      else toast("Ortak e-posta servisi (onovaakademiMail) henüz erişilebilir değil.", true);
    });
    containerEl.querySelector("#mcRefreshBtn")?.addEventListener("click", async () => {
      const btn = containerEl.querySelector("#mcRefreshBtn");
      if (btn) { btn.disabled = true; btn.textContent = "Taranıyor..."; }
      try {
        let scanInfo = "";
        try {
          const sc = await call("scanNow");
          if (sc?.ok) scanInfo = sc.scanned > 0 ? ` (${sc.scanned} hesap tarandı, ${sc.newCount || 0} yeni ileti)` : " (henüz şifreli hesap ekli değil)";
        } catch {
          // Non-blocking if backend offline
        }
        await Promise.all([loadExtras(null, { force: true }), loadAccounts({ withCounts: true, silent: true })]);
        if (state.wsTab === "mailbox" && state.backendStatus === "online") await loadMessages({ includeFolders: true });
        render();
        toast(`Posta kutuları anında güncellendi${scanInfo}.`);
      } finally {
        const b2 = containerEl?.querySelector("#mcRefreshBtn");
        if (b2) { b2.disabled = false; b2.textContent = "↻ Yenile"; }
      }
    });

    containerEl.querySelectorAll("[data-mc-tab]").forEach((b) => b.onclick = () => { state.wsTab = b.dataset.mcTab; render(); });
    containerEl.querySelectorAll("[data-mc-acc]").forEach((b) => b.onclick = () => {
      state.activeAccountId = b.dataset.mcAcc;
      state.activeFolder = "INBOX";
      state.activeMessage = null;
      state.activeMessageKey = "";
      state.wsTab = "mailbox";
      loadMessages({ includeFolders: true, resetPage: true });
    });
    containerEl.querySelectorAll("[data-mc-folder]").forEach((b) => b.onclick = () => {
      state.activeFolder = b.dataset.mcFolder;
      state.activeMessage = null;
      state.activeMessageKey = "";
      loadMessages({ resetPage: true });
    });
    containerEl.querySelectorAll("[data-mc-flt]").forEach((b) => b.onclick = () => { state.filter = b.dataset.mcFlt; render(); });
    containerEl.querySelectorAll("[data-mc-lbl]").forEach((b) => b.onclick = () => { state.labelFilter = b.dataset.mcLbl; render(); });
    containerEl.querySelector("#mcSearchInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { state.search = e.target.value.trim(); loadMessages({ resetPage: true }); }
    });
    containerEl.querySelector("#mcAdvToggleBtn")?.addEventListener("click", () => { state.searchOpen = !state.searchOpen; render(); });
    containerEl.querySelector("#mcAdvClearBtn")?.addEventListener("click", () => { state.advFrom = ""; state.advSubject = ""; state.advSince = ""; state.advBefore = ""; loadMessages({ resetPage: true }); });
    containerEl.querySelector("#mcAdvApplyBtn")?.addEventListener("click", () => {
      state.advFrom = containerEl.querySelector("#mcAdvFrom")?.value || "";
      state.advSubject = containerEl.querySelector("#mcAdvSubj")?.value || "";
      state.advSince = containerEl.querySelector("#mcAdvSince")?.value || "";
      state.advBefore = containerEl.querySelector("#mcAdvBefore")?.value || "";
      loadMessages({ resetPage: true });
    });
    containerEl.querySelector("#mcNewFolderBtn")?.addEventListener("click", async () => {
      const name = prompt("Yeni klasör adı:");
      if (!name?.trim()) return;
      const key = state.activeAccountId;
      state.prefs.customFolders = state.prefs.customFolders || {};
      state.prefs.customFolders[key] = [...new Set([...(state.prefs.customFolders[key] || []), name.trim()])];
      await savePrefs();
      if (state.backendStatus === "online" && key !== "all") {
        await call("createFolder", { accountId: key, name: name.trim() }).catch(() => {});
      }
      render();
      toast(`Klasör eklendi: ${name.trim()}`);
    });
    containerEl.querySelectorAll("[data-mc-renfolder]").forEach((btn) => btn.onclick = async () => {
      const oldPath = btn.dataset.mcRenfolder;
      const newPath = prompt(`"${oldPath}" klasörünün yeni adı:`, oldPath);
      if (!newPath?.trim() || newPath.trim() === oldPath) return;
      const key = state.activeAccountId;
      const cleanNew = newPath.trim();
      state.prefs.customFolders = state.prefs.customFolders || {};
      state.prefs.customFolders[key] = (state.prefs.customFolders[key] || []).map((f) => (f === oldPath ? cleanNew : f));
      await savePrefs();
      if (state.backendStatus === "online" && key !== "all") {
        await call("renameFolder", { accountId: key, oldPath, newPath: cleanNew }).catch((err) => toast(err.message, true));
      }
      if (state.activeFolder === oldPath) state.activeFolder = cleanNew;
      render();
      toast(`Klasör yeniden adlandırıldı: ${cleanNew}`);
    });
    containerEl.querySelectorAll("[data-mc-delfolder]").forEach((btn) => btn.onclick = async () => {
      const path = btn.dataset.mcDelfolder;
      if (!confirm(`"${path}" klasörü kaldırılsın mı?`)) return;
      const key = state.activeAccountId;
      state.prefs.customFolders = state.prefs.customFolders || {};
      state.prefs.customFolders[key] = (state.prefs.customFolders[key] || []).filter((f) => f !== path);
      await savePrefs();
      if (state.backendStatus === "online" && key !== "all") {
        await call("deleteFolder", { accountId: key, path }).catch((err) => toast(err.message, true));
      }
      if (state.activeFolder === path) state.activeFolder = "INBOX";
      render();
      toast(`Klasör kaldırıldı: ${path}`);
    });
    containerEl.querySelector("#mcMarkAllReadBtn")?.addEventListener("click", async () => {
      if (state.backendStatus !== "online" || state.activeAccountId === "all") {
        return toast("Tümünü okundu yapmak için tek bir canlı posta hesabı seçin.", true);
      }
      try {
        await call("markAllRead", { accountId: state.activeAccountId, folder: state.activeFolder });
        toast("Klasördeki tüm iletiler okundu olarak işaretlendi.");
        await loadMessages({ includeFolders: true });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcEmptyFolderBtn")?.addEventListener("click", async () => {
      if (state.backendStatus !== "online" || state.activeAccountId === "all") {
        return toast("Klasörü boşaltmak için tek bir canlı posta hesabı seçin.", true);
      }
      if (!confirm(`"${state.activeFolder}" klasöründeki tüm iletiler kalıcı olarak silinecek. Devam edilsin mi?`)) return;
      try {
        await call("emptyFolder", { accountId: state.activeAccountId, folder: state.activeFolder });
        toast("Klasör boşaltıldı.");
        await loadMessages({ includeFolders: true });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcAddLabelBtn")?.addEventListener("click", async () => {
      const label = prompt("Yeni etiket adı:");
      if (!label?.trim()) return;
      const color = prompt("Etiket rengi (hex, örn #2563EB):", "#1D4ED8") || "#1D4ED8";
      const id = uidGen("lbl");
      await setDoc(doc(db, "mailLabels", id), { tenantId: TENANT_ID, label: label.trim(), color });
      await loadExtras(["labels"]);
      render();
      toast("Etiket oluşturuldu.");
    });

    containerEl.querySelector("#mcSelectAll")?.addEventListener("change", (e) => {
      const visible = getFilteredMessages();
      if (e.target.checked) visible.forEach((it) => state.selectedKeys.add(msgKeyOf(it)));
      else visible.forEach((it) => state.selectedKeys.delete(msgKeyOf(it)));
      render();
    });
    containerEl.querySelectorAll("[data-mc-sel]").forEach((cb) => cb.onclick = (e) => {
      e.stopPropagation();
      const k = cb.dataset.mcSel;
      if (cb.checked) state.selectedKeys.add(k);
      else state.selectedKeys.delete(k);
      render();
    });
    containerEl.querySelectorAll("[data-mc-rowstar]").forEach((btn) => btn.onclick = async (e) => {
      e.stopPropagation();
      const it = state.messages.find((x) => msgKeyOf(x) === btn.dataset.mcRowstar);
      if (!it || state.backendStatus !== "online") return toast("Canlı posta sunucusu henüz bağlı değil.", true);
      try {
        if (it.flagged) await call("setFlags", { accountId: it.accountId, folder: it.folder, uids: [it.uid], removeFlags: ["\\Flagged"] });
        else await call("setFlags", { accountId: it.accountId, folder: it.folder, uids: [it.uid], addFlags: ["\\Flagged"] });
        it.flagged = !it.flagged;
        render();
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelectorAll("[data-mc-rowdel]").forEach((btn) => btn.onclick = async (e) => {
      e.stopPropagation();
      const it = state.messages.find((x) => msgKeyOf(x) === btn.dataset.mcRowdel);
      if (!it || state.backendStatus !== "online") return toast("Canlı posta sunucusu henüz bağlı değil.", true);
      const isPerm = /trash|çöp|deleted|junk|spam|gereksiz/i.test(it.folder || "");
      if (isPerm && !confirm("Bu e-posta kalıcı olarak silinecek. Devam edilsin mi?")) return;
      try {
        await call("deleteMessages", { accountId: it.accountId, folder: it.folder, uids: [it.uid], permanent: isPerm });
        if (state.activeMessageKey === msgKeyOf(it)) { state.activeMessage = null; state.activeMessageKey = ""; }
        toast(isPerm ? "E-posta kalıcı olarak silindi." : "E-posta Çöp Kutusuna taşındı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelectorAll("[data-mc-open]").forEach((row) => row.onclick = () => {
      const it = state.messages.find((x) => msgKeyOf(x) === row.dataset.mcOpen);
      if (it) openMessage(it);
    });
    containerEl.querySelectorAll("[data-mc-bulk]").forEach((b) => b.onclick = async () => {
      if (!state.selectedKeys.size) return toast("Önce ileti seçin.", true);
      if (state.backendStatus !== "online") return toast("Canlı posta sunucusu henüz bağlı değil.", true);
      const act = b.dataset.mcBulk;
      if (act === "delete" && /trash|çöp|deleted|junk|spam|gereksiz/i.test(state.activeFolder)) {
        if (!confirm(`Seçili ${state.selectedKeys.size} e-posta kalıcı olarak silinecek. Devam edilsin mi?`)) return;
      }
      const groups = new Map();
      for (const k of state.selectedKeys) {
        const [accountId, folder, uidStr] = k.split("::");
        const gk = `${accountId}::${folder}`;
        if (!groups.has(gk)) groups.set(gk, { accountId, folder, uids: [] });
        groups.get(gk).uids.push(Number(uidStr));
      }
      try {
        for (const g of groups.values()) {
          if (act === "read") await call("setFlags", { ...g, addFlags: ["\\Seen"] });
          else if (act === "unread") await call("setFlags", { ...g, removeFlags: ["\\Seen"] });
          else if (act === "star") await call("setFlags", { ...g, addFlags: ["\\Flagged"] });
          else if (act === "unstar") await call("setFlags", { ...g, removeFlags: ["\\Flagged"] });
          else if (act === "archive") await call("moveMessages", { ...g, targetRole: "archive", targetFolder: "Archive" });
          else if (act === "spam") await call("moveMessages", { ...g, targetRole: "junk", targetFolder: "Junk" });
          else if (act === "notspam") await call("moveMessages", { ...g, targetRole: "inbox", targetFolder: "INBOX" });
          else if (act === "delete") await call("deleteMessages", { ...g, permanent: /trash|çöp|deleted|junk|spam|gereksiz/i.test(g.folder) });
        }
        state.selectedKeys.clear();
        state.activeMessage = null;
        state.activeMessageKey = "";
        toast("Toplu işlem tamamlandı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcBulkMoveSel")?.addEventListener("change", async (e) => {
      const target = e.target.value;
      e.target.value = "";
      if (!target) return;
      if (!state.selectedKeys.size) return toast("Önce ileti seçin.", true);
      if (state.backendStatus !== "online") return toast("Canlı posta sunucusu henüz bağlı değil.", true);
      const groups = new Map();
      for (const k of state.selectedKeys) {
        const [accountId, folder, uidStr] = k.split("::");
        const gk = `${accountId}::${folder}`;
        if (!groups.has(gk)) groups.set(gk, { accountId, folder, uids: [] });
        groups.get(gk).uids.push(Number(uidStr));
      }
      try {
        for (const g of groups.values()) {
          await call("moveMessages", { ...g, targetRole: target, targetFolder: target });
        }
        state.selectedKeys.clear();
        state.activeMessage = null;
        state.activeMessageKey = "";
        toast("Seçilen iletiler taşındı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcRunRulesBtn")?.addEventListener("click", async () => {
      if (state.backendStatus !== "online") return toast(`${state.rules.length} kural kayıtlı; ortak e-posta servisi bağlandığında otomatik uygulanır.`);
      try {
        const res = await call("applyRules", { accountId: state.activeAccountId, folder: state.activeFolder });
        toast(`${res?.matched || 0} iletiye kural uygulandı.`);
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });

    // Reading pane actions
    const am = state.activeMessage;
    containerEl.querySelector("#mcReplyBtn")?.addEventListener("click", () => am && openCompose({ mode: "reply", message: am, accountId: am.accountId }));
    containerEl.querySelector("#mcReplyAllBtn")?.addEventListener("click", () => am && openCompose({ mode: "replyAll", message: am, accountId: am.accountId }));
    containerEl.querySelector("#mcFwdBtn")?.addEventListener("click", () => am && openCompose({ mode: "forward", message: am, accountId: am.accountId }));
    containerEl.querySelector("#mcMarkUnreadBtn")?.addEventListener("click", async () => {
      if (!am) return;
      try {
        await call("setFlags", { accountId: am.accountId, folder: am.folder, uids: [am.uid], removeFlags: ["\\Seen"] });
        const row = state.messages.find((x) => msgKeyOf(x) === msgKeyOf(am));
        if (row) row.seen = false;
        const acc = state.accounts.find((a) => a.id === am.accountId);
        if (acc?.summary) acc.summary.inboxUnseen = Number(acc.summary.inboxUnseen || 0) + 1;
        notifyUnread();
        toast("Okunmadı olarak işaretlendi.");
        render();
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcStarBtn")?.addEventListener("click", async () => {
      if (!am) return;
      const row = state.messages.find((x) => msgKeyOf(x) === msgKeyOf(am));
      const flagged = Boolean(row?.flagged);
      try {
        if (flagged) await call("setFlags", { accountId: am.accountId, folder: am.folder, uids: [am.uid], removeFlags: ["\\Flagged"] });
        else await call("setFlags", { accountId: am.accountId, folder: am.folder, uids: [am.uid], addFlags: ["\\Flagged"] });
        if (row) row.flagged = !flagged;
        toast(flagged ? "Yıldız kaldırıldı." : "Yıldızlandı.");
        render();
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcArchiveBtn")?.addEventListener("click", async () => {
      if (!am) return;
      const isBack = /archive|arşiv|trash|çöp|deleted/i.test(am.folder || "");
      try {
        await call("moveMessages", { accountId: am.accountId, folder: am.folder, uids: [am.uid], targetRole: isBack ? "inbox" : "archive", targetFolder: isBack ? "INBOX" : "Archive" });
        state.activeMessage = null;
        state.activeMessageKey = "";
        toast(isBack ? "Gelen Kutusuna taşındı." : "Arşive taşındı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcSpamBtn")?.addEventListener("click", async () => {
      if (!am) return;
      const inSpam = /junk|spam|gereksiz/i.test(am.folder || "");
      try {
        await call("moveMessages", { accountId: am.accountId, folder: am.folder, uids: [am.uid], targetRole: inSpam ? "inbox" : "junk", targetFolder: inSpam ? "INBOX" : "Junk" });
        state.activeMessage = null;
        state.activeMessageKey = "";
        toast(inSpam ? "İleti Gelen Kutusuna geri taşındı." : "Spam (Gereksiz) klasörüne taşındı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcDeleteBtn")?.addEventListener("click", async () => {
      if (!am) return;
      const isPerm = /trash|çöp|deleted|junk|spam|gereksiz/i.test(am.folder || "");
      if (isPerm && !confirm("Bu e-posta kalıcı olarak silinecek. Devam edilsin mi?")) return;
      try {
        await call("deleteMessages", { accountId: am.accountId, folder: am.folder, uids: [am.uid], permanent: isPerm });
        state.activeMessage = null;
        state.activeMessageKey = "";
        toast(isPerm ? "E-posta kalıcı olarak silindi." : "E-posta Çöp Kutusuna taşındı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcMoveSel")?.addEventListener("change", async (e) => {
      const target = e.target.value;
      e.target.value = "";
      if (!am || !target) return;
      try {
        await call("moveMessages", { accountId: am.accountId, folder: am.folder, uids: [am.uid], targetRole: target, targetFolder: target });
        state.activeMessage = null;
        state.activeMessageKey = "";
        toast("İleti seçilen klasöre taşındı.");
        await loadMessages({ includeFolders: false });
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcPrintBtn")?.addEventListener("click", () => {
      if (!am) return;
      const win = window.open("", "_blank", "width=820,height=680");
      if (!win) return toast("Yazdırma penceresi tarayıcı tarafından engellendi.", true);
      const safeBody = sanitizeRichHtml(am.html || esc(am.text || "").replace(/\n/g, "<br>"), { blockRemote: !state.allowRemoteImages }).html;
      win.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(am.subject || "E-posta")}</title><style>body{font-family:Inter,Arial,sans-serif;padding:28px;color:#0F172A;line-height:1.55;}h1{font-size:20px;margin:0 0 8px;}.meta{font-size:12.5px;color:#475569;border-bottom:1px solid #CBD5E1;padding-bottom:12px;margin-bottom:18px;}</style></head><body><h1>${esc(am.subject || "(Konusuz)")}</h1><div class="meta"><strong>Kimden:</strong> ${esc(fmtAddrLine(am.from))}<br><strong>Kime:</strong> ${esc(fmtRecipients(am.to))}<br><strong>Tarih:</strong> ${esc(fmtMailDate(am.date, true))}</div><div>${safeBody}</div></body></html>`);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    });
    containerEl.querySelector("#mcPinBtn")?.addEventListener("click", () => am && togglePin(msgKeyOf(am)));
    containerEl.querySelector("#mcSnoozeSel")?.addEventListener("change", (e) => {
      if (!am || !e.target.value) return;
      const now = new Date();
      let until = Date.now() + 3600_000;
      if (e.target.value === "tomorrow") { now.setDate(now.getDate() + 1); now.setHours(9, 0, 0, 0); until = now.getTime(); }
      else if (e.target.value === "week") { now.setDate(now.getDate() + 7); now.setHours(9, 0, 0, 0); until = now.getTime(); }
      snoozeMessage(msgKeyOf(am), until);
    });
    containerEl.querySelector("#mcAiAnalyzeBtn")?.addEventListener("click", () => {
      if (!am) return;
      state.activeAnalysis = localAnalyzeMessage(am);
      render();
    });
    containerEl.querySelectorAll("[data-mc-qrep]").forEach((b) => b.onclick = () => {
      const text = state.activeAnalysis?.suggestedReplies?.[Number(b.dataset.mcQrep)] || "";
      if (am) openCompose({ mode: "reply", message: am, accountId: am.accountId, bodyOverride: text });
    });
    containerEl.querySelector("#mcBlockSenderBtn")?.addEventListener("click", async () => {
      if (!am) return;
      const pat = fmtSenderEmail(am.from);
      if (!pat) return;
      await setDoc(doc(db, "mailSpamBlocklist", pat.replace(/[^a-z0-9@._-]/g, "_")), { tenantId: TENANT_ID, pattern: pat, createdAt: serverTimestamp() });
      await loadExtras(["blocklist"]);
      if (state.backendStatus === "online" && !/junk|spam|gereksiz/i.test(am.folder || "")) {
        await call("moveMessages", { accountId: am.accountId, folder: am.folder, uids: [am.uid], targetRole: "junk", targetFolder: "Junk" }).catch(() => {});
        state.activeMessage = null;
        state.activeMessageKey = "";
        await loadMessages({ includeFolders: false });
        toast(`${pat} engellendi ve Spam klasörüne taşındı.`);
        return;
      }
      toast(`${pat} engellendi.`);
      render();
    });
    containerEl.querySelector("#mcToCrmBtn")?.addEventListener("click", async () => {
      if (!am) return;
      await addDoc(collection(db, "form_submissions"), {
        tenantId: TENANT_ID,
        referenceNumber: `OZB-MAIL-${Date.now().toString(36).toUpperCase()}`,
        fullName: fmtSender(am.from),
        phone: "-",
        email: fmtSenderEmail(am.from),
        courseTitle: am.subject || "E-posta Talebi",
        message: String(am.text || "").slice(0, 1500),
        formType: "contact",
        priority: "normal",
        kvkkConsent: true,
        status: "new",
        isRead: false,
        isArchived: false,
        createdAt: serverTimestamp(),
      });
      toast("İleti CRM Gelen Kutusuna eklendi.");
    });
    containerEl.querySelector("#mcHeadersBtn")?.addEventListener("click", () => am && showHeadersModal(am));
    containerEl.querySelector("#mcRawBtn")?.addEventListener("click", async () => {
      if (!am) return;
      try {
        const r = await call("getRawMessage", { accountId: am.accountId, folder: am.folder, uid: am.uid });
        downloadText(`${am.uid}.eml`, r.raw || "", "message/rfc822;charset=utf-8");
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcImgToggleBtn")?.addEventListener("click", () => { state.allowRemoteImages = !state.allowRemoteImages; render(); });
    containerEl.querySelector("#mcModeBtn")?.addEventListener("click", () => { state.viewMode = state.viewMode === "html" ? "text" : "html"; render(); });
    containerEl.querySelectorAll("[data-mc-msglbl]").forEach((b) => b.onclick = () => am && toggleLabel(am, b.dataset.mcMsglbl));
    containerEl.querySelectorAll("[data-mc-att]").forEach((b) => b.onclick = async () => {
      if (!am) return;
      const idx = Number(b.dataset.mcAtt);
      const att = am.attachments[idx];
      try {
        const file = await call("downloadAttachment", { accountId: am.accountId, folder: am.folder, uid: am.uid, attachmentIndex: idx });
        showAttachmentPreviewModal(att, file.contentBase64);
      } catch (err) { toast(err.message, true); }
    });

    // Forms tab
    containerEl.querySelectorAll("[data-mc-replyform]").forEach((b) => b.onclick = () => {
      const s = getSubmissions().find((x) => x.id === b.dataset.mcReplyform);
      if (s) openCompose({ toOverride: s.email, subjectOverride: `Re: ${s.courseTitle || "Talebiniz"}`, bodyOverride: `Merhaba ${s.fullName || ""},\n\n` });
    });
    containerEl.querySelectorAll("[data-mc-openform]").forEach((b) => b.onclick = () => openSubmission?.(b.dataset.mcOpenform));
    containerEl.querySelectorAll("[data-mc-delform]").forEach((b) => b.onclick = async () => {
      const id = b.dataset.mcDelform;
      const s = getSubmissions().find((x) => x.id === id);
      if (!confirm(`${s?.fullName || "Bu"} form mesajını kalıcı olarak silmek istiyor musunuz?`)) return;
      try {
        await deleteDoc(doc(db, "form_submissions", id));
        toast("Form mesajı silindi.");
        render();
      } catch (err) { toast(err?.message || "Form mesajı silinemedi.", true); }
    });
    containerEl.querySelectorAll("[data-mc-delarchive]").forEach((b) => b.onclick = async () => {
      if (!confirm("Bu arşiv kaydını silmek istiyor musunuz?")) return;
      try {
        await deleteDoc(doc(db, "mailArchive", b.dataset.mcDelarchive));
        await loadExtras(["archive"]);
        render();
        toast("Arşiv kaydı silindi.");
      } catch (err) { toast(err?.message || "Arşiv kaydı silinemedi.", true); }
    });

    // Drafts & Scheduled
    containerEl.querySelectorAll("[data-mc-sendnow]").forEach((b) => b.onclick = async () => {
      const s = state.scheduled.find((x) => x.id === b.dataset.mcSendnow);
      if (!s) return;
      await deleteDoc(doc(db, "mailScheduled", s.id)).catch(() => {});
      await loadExtras(["scheduled"]);
      executeRealSend({ ...s, accountId: s.accountId }, s.accountEmail || "info@onurozbay.com.tr");
    });
    containerEl.querySelectorAll("[data-mc-cancelsch]").forEach((b) => b.onclick = async () => {
      try {
        await deleteDoc(doc(db, "mailScheduled", b.dataset.mcCancelsch));
        await loadExtras(["scheduled"]);
        render();
        toast("Zamanlanmış gönderim iptal edildi.");
      } catch (err) { toast(err?.message || "İptal edilemedi.", true); }
    });
    containerEl.querySelectorAll("[data-mc-opendraft]").forEach((b) => b.onclick = () => {
      const d = state.drafts.find((x) => x.id === b.dataset.mcOpendraft);
      if (d) openCompose({ mode: "draft", message: d, accountId: d.accountId });
    });
    containerEl.querySelectorAll("[data-mc-deldraft]").forEach((b) => b.onclick = async () => {
      try {
        await deleteDoc(doc(db, "mailDrafts", b.dataset.mcDeldraft));
        await loadExtras(["drafts"]);
        render();
        toast("Taslak silindi.");
      } catch (err) { toast(err?.message || "Taslak silinemedi.", true); }
    });

    // Contacts (targeted tbody update preserves input focus!)
    let conSearchTimer = 0;
    const bindContactActions = () => {
      containerEl.querySelectorAll("[data-mc-mailto]").forEach((b) => b.onclick = () => openCompose({ toOverride: b.dataset.mcMailto }));
      containerEl.querySelectorAll("[data-mc-delcon]").forEach((b) => b.onclick = async () => {
        try {
          await deleteDoc(doc(db, "mailContacts", b.dataset.mcDelcon));
          await loadExtras(["contacts"]);
          render();
          toast("Kişi silindi.");
        } catch (err) { toast(err?.message || "Kişi silinemedi.", true); }
      });
    };
    containerEl.querySelector("#mcConSearch")?.addEventListener("input", (e) => {
      state.contactSearch = e.target.value;
      clearTimeout(conSearchTimer);
      conSearchTimer = setTimeout(() => {
        const tbody = containerEl?.querySelector("#mcConTbody");
        if (!tbody) return;
        const q = state.contactSearch.toLocaleLowerCase("tr-TR");
        const nextList = state.contacts.filter((c) => {
          if (state.contactGroupFilter !== "all" && (c.group || "Genel") !== state.contactGroupFilter) return false;
          if (!q) return true;
          return `${c.name || ""} ${c.email || ""} ${c.company || ""} ${c.phone || ""}`.toLocaleLowerCase("tr-TR").includes(q);
        });
        tbody.innerHTML = nextList.map((c) => `<tr>
          <td><strong>${esc(c.name || "-")}</strong></td>
          <td>${esc(c.email)}</td>
          <td>${esc(c.phone || "-")}</td>
          <td>${esc(c.company || "-")}</td>
          <td><span class="pill pill-muted">${esc(c.group || "Genel")}</span></td>
          <td style="display:flex;gap:6px;">
            <button type="button" class="btn btn-primary btn-sm" data-mc-mailto="${esc(c.email)}">Yaz</button>
            <button type="button" class="btn btn-danger btn-sm" data-mc-delcon="${esc(c.id)}">Sil</button>
          </td>
        </tr>`).join("") || `<tr><td colspan="6" class="empty-state">Kişi bulunamadı.</td></tr>`;
        bindContactActions();
      }, 90);
    });
    containerEl.querySelectorAll("[data-mc-cgrp]").forEach((b) => b.onclick = () => { state.contactGroupFilter = b.dataset.mcCgrp; render(); });
    containerEl.querySelector("#mcConForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = containerEl.querySelector("#mcConEmail").value.trim().toLowerCase();
      try {
        await setDoc(doc(db, "mailContacts", email.replace(/[^a-z0-9@._-]/g, "_").slice(0, 100)), {
          tenantId: TENANT_ID,
          email,
          name: containerEl.querySelector("#mcConName").value.trim(),
          phone: containerEl.querySelector("#mcConPhone").value.trim(),
          company: containerEl.querySelector("#mcConComp").value.trim(),
          group: containerEl.querySelector("#mcConGrp").value,
          createdAt: serverTimestamp(),
        }, { merge: true });
        await loadExtras(["contacts"]);
        render();
        toast("Kişi kaydedildi.");
      } catch (err) { toast(err?.message || "Kişi kaydedilemedi.", true); }
    });
    containerEl.querySelector("#mcConImport")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const rows = parseCsvRows(await f.text());
      for (const r of rows) {
        await setDoc(doc(db, "mailContacts", r.email.replace(/[^a-z0-9@._-]/g, "_").slice(0, 100)), { tenantId: TENANT_ID, ...r, createdAt: serverTimestamp() }, { merge: true });
      }
      await loadExtras(["contacts"]);
      render();
      toast(`${rows.length} kişi içe aktarıldı.`);
    });
    containerEl.querySelector("#mcConExport")?.addEventListener("click", () => {
      const lines = ["name,email,phone,company,group", ...state.contacts.map((c) => [c.name, c.email, c.phone, c.company, c.group].map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(","))];
      downloadText("onurozbay-kisiler.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    });
    bindContactActions();

    // Templates
    containerEl.querySelector("#mcTplForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await addDoc(collection(db, "mailTemplates"), {
          tenantId: TENANT_ID,
          name: containerEl.querySelector("#mcTplName").value.trim(),
          subject: containerEl.querySelector("#mcTplSubj").value.trim(),
          body: containerEl.querySelector("#mcTplBody").value,
          createdAt: serverTimestamp(),
        });
        await loadExtras(["templates"]);
        render();
        toast("Şablon kaydedildi.");
      } catch (err) { toast(err?.message || "Şablon kaydedilemedi.", true); }
    });
    containerEl.querySelectorAll("[data-mc-usetpl]").forEach((b) => b.onclick = () => {
      const tpl = [...BUILTIN_TEMPLATES, ...state.templates].find((x) => x.id === b.dataset.mcUsetpl);
      if (tpl) openCompose({ subjectOverride: applyTemplateVars(tpl.subject), bodyOverride: applyTemplateVars(tpl.body) });
    });
    containerEl.querySelectorAll("[data-mc-deltpl]").forEach((b) => b.onclick = async () => {
      try {
        await deleteDoc(doc(db, "mailTemplates", b.dataset.mcDeltpl));
        await loadExtras(["templates"]);
        render();
        toast("Şablon silindi.");
      } catch (err) { toast(err?.message || "Şablon silinemedi.", true); }
    });

    // Rules & Blocklist
    containerEl.querySelector("#mcRuleForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const tgt = containerEl.querySelector("#mcRuleTarget").value.trim();
        await addDoc(collection(db, "mailRules"), {
          tenantId: TENANT_ID,
          accountId: state.activeAccountId === "all" ? "all" : state.activeAccountId,
          name: containerEl.querySelector("#mcRuleName").value.trim(),
          field: containerEl.querySelector("#mcRuleField").value,
          condition: containerEl.querySelector("#mcRuleCond").value,
          value: containerEl.querySelector("#mcRuleVal").value.trim(),
          action: containerEl.querySelector("#mcRuleAct").value,
          target: tgt,
          targetFolder: tgt,
          enabled: true,
          createdAt: serverTimestamp(),
        });
        await loadExtras(["rules"]);
        render();
        toast("Kural eklendi.");
      } catch (err) { toast(err?.message || "Kural eklenemedi.", true); }
    });
    containerEl.querySelectorAll("[data-mc-delrule]").forEach((b) => b.onclick = async () => {
      try {
        await deleteDoc(doc(db, "mailRules", b.dataset.mcDelrule));
        await loadExtras(["rules"]);
        render();
        toast("Kural silindi.");
      } catch (err) { toast(err?.message || "Kural silinemedi.", true); }
    });
    containerEl.querySelector("#mcBlockForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pat = containerEl.querySelector("#mcBlockPattern").value.trim().toLowerCase();
      try {
        await setDoc(doc(db, "mailSpamBlocklist", pat.replace(/[^a-z0-9@._-]/g, "_").slice(0, 100)), { tenantId: TENANT_ID, pattern: pat, createdAt: serverTimestamp() });
        await loadExtras(["blocklist"]);
        render();
        toast(`${pat} engellendi.`);
      } catch (err) { toast(err?.message || "Engelleme başarısız.", true); }
    });
    containerEl.querySelectorAll("[data-mc-unblock]").forEach((b) => b.onclick = async () => {
      try {
        await deleteDoc(doc(db, "mailSpamBlocklist", b.dataset.mcUnblock));
        await loadExtras(["blocklist"]);
        render();
        toast("Engel kaldırıldı.");
      } catch (err) { toast(err?.message || "Engel kaldırılamadı.", true); }
    });

    // Forwarding
    containerEl.querySelector("#mcFwdForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const accId = containerEl.querySelector("#mcFwdAcc").value;
      const src = state.accounts.find((a) => a.id === accId);
      try {
        await addDoc(collection(db, "mailForwardingRules"), {
          tenantId: TENANT_ID,
          accountId: accId,
          sourceEmail: src?.email || accId,
          forwardTo: containerEl.querySelector("#mcFwdTo").value.trim().toLowerCase(),
          includeAttachments: containerEl.querySelector("#mcFwdAtt").checked,
          enabled: true,
          createdAt: serverTimestamp(),
        });
        await loadExtras(["forwarding"]);
        render();
        toast("Yönlendirme kuralı eklendi.");
      } catch (err) { toast(err?.message || "Kural eklenemedi.", true); }
    });
    containerEl.querySelectorAll("[data-mc-togfwd]").forEach((b) => b.onclick = async () => {
      const r = state.forwardingRules.find((x) => x.id === b.dataset.mcTogfwd);
      if (!r) return;
      try {
        await setDoc(doc(db, "mailForwardingRules", r.id), { enabled: r.enabled === false }, { merge: true });
        await loadExtras(["forwarding"]);
        render();
      } catch (err) { toast(err?.message || "Güncellenemedi.", true); }
    });
    containerEl.querySelectorAll("[data-mc-delfwd]").forEach((b) => b.onclick = async () => {
      try {
        await deleteDoc(doc(db, "mailForwardingRules", b.dataset.mcDelfwd));
        await loadExtras(["forwarding"]);
        render();
        toast("Yönlendirme kuralı silindi.");
      } catch (err) { toast(err?.message || "Silinemedi.", true); }
    });

    // Archive
    containerEl.querySelector("#mcRunArchiveBtn")?.addEventListener("click", async () => {
      if (state.backendStatus !== "online") return toast("Toplu IMAP arşivleme için ortak e-posta servisi (onovaakademiMail) gerekir.", true);
      try { await call("archiveMessages", { accountId: state.activeAccountId, olderThanDays: 365 }); toast("Arşivleme tamamlandı."); } catch (err) { toast(err.message, true); }
    });

    // Tracking
    containerEl.querySelectorAll("[data-mc-followup]").forEach((b) => b.onclick = () => {
      const s = getSubmissions().find((x) => x.id === b.dataset.mcFollowup);
      if (s) openCompose({ toOverride: s.email || "", subjectOverride: `Takip: ${s.courseTitle || "Talebiniz"}`, bodyOverride: applyTemplateVars(BUILTIN_TEMPLATES[3].body, { name: s.fullName }) });
    });

    // AI tab
    containerEl.querySelector("#mcGenReportBtn")?.addEventListener("click", () => {
      const subs = getSubmissions().filter((s) => !s.isArchived && s.status !== "spam");
      const pending = unansweredQuotesList().length;
      state.aiReport = [
        `Onur Özbay & ONOVA Günlük E-posta Raporu — ${new Date().toLocaleString("tr-TR")}`,
        `• Tanımlı Hesaplar: ${state.accounts.map((a) => a.email).join(", ")}`,
        `• Canlı IMAP Durumu: ${state.backendStatus === "online" ? "Bağlı" : "Cloud Functions yayını bekleniyor"}`,
        `• Aktif Form / Lead Kaydı: ${subs.length}`,
        `• Yanıt Bekleyen Talep / Teklif: ${pending}`,
        `• Zamanlanmış Gönderim: ${state.scheduled.length} | Taslak: ${state.drafts.length}`,
        `• Kişiler: ${state.contacts.length} | Kurallar: ${state.rules.length} | Spam Engeli: ${state.blocklist.length} | Yönlendirme: ${state.forwardingRules.length}`,
        ``,
        `Öneri: ${pending > 0 ? `Öncelikle ${pending} adet yanıt bekleyen talebi "Takip" sekmesinden inceleyip şablonla dönüş yapın.` : "Tüm talepler güncel görünüyor."}`,
      ].join("\n");
      render();
    });
    containerEl.querySelector("#mcAiPrefForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      state.prefs.aiProvider = containerEl.querySelector("#mcAiProv").value;
      state.prefs.aiModel = containerEl.querySelector("#mcAiModel").value.trim() || "gpt-4o-mini";
      await savePrefs();
      toast("AI tercihleri kaydedildi.");
    });

    // Automation tab
    containerEl.querySelector("#mcSaveAutoBtn")?.addEventListener("click", async () => {
      state.prefs.dailyDigest = containerEl.querySelector("#mcAutoDigest").checked;
      state.prefs.urgentTelegram = containerEl.querySelector("#mcAutoUrgent").checked;
      state.prefs.followUpReminder = containerEl.querySelector("#mcAutoFollow").checked;
      state.prefs.telegramBotHandle = containerEl.querySelector("#mcTgHandle").value.trim();
      await savePrefs();
      toast("Otomasyon ve Telegram tercihleri kaydedildi.");
    });

    // Settings tab
    containerEl.querySelector("#mcPrefTheme")?.addEventListener("change", (e) => { state.prefs.theme = e.target.value; savePrefs(); render(); });
    containerEl.querySelector("#mcPrefUndo")?.addEventListener("change", (e) => { state.prefs.undoSendSeconds = Number(e.target.value); savePrefs(); toast("Geri alma süresi güncellendi."); });
    containerEl.querySelector("#mcPrefPoll")?.addEventListener("change", (e) => { state.prefs.autoPoll = e.target.checked; savePrefs(); });
    containerEl.querySelector("#mcShowAddAccBtn")?.addEventListener("click", () => { state.showAddAccount = true; render(); });
    containerEl.querySelector("#mcCancelAddAccBtn")?.addEventListener("click", () => { state.showAddAccount = false; render(); });
    containerEl.querySelectorAll("[data-mc-editacc]").forEach((b) => b.onclick = () => { state.showAddAccount = false; state.editingAccountId = b.dataset.mcEditacc; render(); });
    containerEl.querySelector("#mcNewAccForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = containerEl.querySelector("#mcNaEmail").value.trim().toLowerCase();
      const id = uidGen("acc");
      try {
        await setDoc(doc(db, "mailAccountSettings", id), {
          tenantId: TENANT_ID,
          email,
          displayName: containerEl.querySelector("#mcNaName").value.trim() || email,
          department: containerEl.querySelector("#mcNaDept").value.trim(),
          color: containerEl.querySelector("#mcNaColor").value || "#1D4ED8",
          imapHost: containerEl.querySelector("#mcNaImapHost").value.trim(),
          imapPort: Number(containerEl.querySelector("#mcNaImapPort").value || 993),
          smtpHost: containerEl.querySelector("#mcNaSmtpHost").value.trim(),
          smtpPort: Number(containerEl.querySelector("#mcNaSmtpPort").value || 465),
          quotaLimitMb: Number(containerEl.querySelector("#mcNaQuota").value || 1024),
          allowedRoles: ["super_admin", "admin"],
          signatureEnabled: true,
          updatedAt: serverTimestamp(),
        });
        state.showAddAccount = false;
        state.editingAccountId = id;
        await loadExtras(["accounts"]);
        render();
        toast(`${email} eklendi.`);
      } catch (err) { toast(err?.message || "Hesap eklenemedi.", true); }
    });
    containerEl.querySelector("#mcTestCredsBtn")?.addEventListener("click", async () => {
      try {
        const res = await call("testAccount", { accountId: state.editingAccountId });
        toast(`Bağlantı başarılı! IMAP ✓ SMTP ✓ (${res.inboxMessages || 0} ileti)`);
      } catch (err) { toast(err.message, true); }
    });
    containerEl.querySelector("#mcRemoveAccBtn")?.addEventListener("click", async () => {
      if (state.editingAccountId === "onurozbay" || state.editingAccountId === "info") {
        return toast("Ana kurumsal hesaplar silinemez.", true);
      }
      if (!confirm("Bu posta hesabı ve kasa kaydı kaldırılsın mı?")) return;
      try {
        if (state.backendStatus === "online") {
          await call("removeAccount", { accountId: state.editingAccountId });
        } else {
          await deleteDoc(doc(db, "mailAccountSettings", state.editingAccountId)).catch(() => {});
        }
        await loadExtras(["accounts"]);
        render();
        toast("Hesap kaldırıldı.");
      } catch (err) { toast(err.message, true); }
    });

    const sigHtmlEl = containerEl.querySelector("#mcAsSigHtml");
    const sigTextEl = containerEl.querySelector("#mcAsSig");
    const sigPrevEl = containerEl.querySelector("#mcSigPreview");
    const renderSigPrev = () => {
      if (!sigPrevEl) return;
      const raw = (sigHtmlEl?.value || "").trim();
      sigPrevEl.innerHTML = raw ? sanitizeRichHtml(raw, { blockRemote: false }).html : `<span style="font-size:12px;color:#475569;">Önizleme için hazır imza seçin veya HTML girin.</span>`;
    };
    renderSigPrev();
    sigHtmlEl?.addEventListener("input", renderSigPrev);
    containerEl.querySelectorAll("[data-sig-preset]").forEach((btn) => btn.onclick = () => {
      const p = SIG_PRESETS[btn.dataset.sigPreset];
      if (!p) return;
      const sigReplyEl = containerEl.querySelector("#mcAsSigReply");
      const sigReplyHtmlEl = containerEl.querySelector("#mcAsSigReplyHtml");
      if (sigTextEl) sigTextEl.value = p.text;
      if (sigHtmlEl) sigHtmlEl.value = p.html;
      if (sigReplyEl && p.replyText) sigReplyEl.value = p.replyText;
      if (sigReplyHtmlEl && p.replyHtml) sigReplyHtmlEl.value = p.replyHtml;
      renderSigPrev();
      toast("İmza şablonu yüklendi. Kaydetmek için Ayarları Kaydet'e basın.");
    });
    containerEl.querySelector("#mcSigCopyRich")?.addEventListener("click", async () => {
      const htmlVal = (sigHtmlEl?.value || "").trim();
      if (!htmlVal) return toast("Önce bir HTML imza girin.", true);
      try {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([htmlVal], { type: "text/html" }),
          "text/plain": new Blob([sigTextEl?.value || "Doç. Dr. Onur Özbay"], { type: "text/plain" }),
        })]);
        toast("Görsel imza kopyalandı.");
      } catch { toast("Kopyalama başarısız oldu.", true); }
    });
    containerEl.querySelector("#mcSigCopyHtml")?.addEventListener("click", async () => {
      const htmlVal = (sigHtmlEl?.value || "").trim();
      if (!htmlVal) return toast("Önce bir HTML imza girin.", true);
      try {
        await navigator.clipboard.writeText(htmlVal);
        toast("HTML kodu kopyalandı.");
      } catch { toast("Kopyalama başarısız oldu.", true); }
    });
    containerEl.querySelector("#mcSigDownloadHtml")?.addEventListener("click", () => {
      const htmlVal = (sigHtmlEl?.value || "").trim();
      if (!htmlVal) return toast("Önce bir HTML imza girin.", true);
      downloadText(`imza-${state.editingAccountId}.html`, htmlVal, "text/html;charset=utf-8");
      toast("HTML imza indirildi.");
    });
    containerEl.querySelector("#mcSigDarkToggle")?.addEventListener("click", (e) => {
      if (!sigPrevEl) return;
      const isDark = sigPrevEl.dataset.dark === "1";
      sigPrevEl.dataset.dark = isDark ? "0" : "1";
      sigPrevEl.style.background = isDark ? "#FFFFFF" : "#1E293B";
      e.currentTarget.textContent = isDark ? "Koyu Zemin Testi" : "Açık Zemin";
    });

    containerEl.querySelector("#mcAccSetForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const acc = state.accounts.find((a) => a.id === state.editingAccountId);
      if (!acc) return;
      const patch = {
        tenantId: TENANT_ID,
        email: acc.email,
        displayName: containerEl.querySelector("#mcAsName").value.trim(),
        department: containerEl.querySelector("#mcAsDept").value.trim(),
        defaultReplyTo: containerEl.querySelector("#mcAsReplyTo").value.trim(),
        color: containerEl.querySelector("#mcAsColor").value,
        signatureEnabled: containerEl.querySelector("#mcAsSigOn").checked,
        signatureText: containerEl.querySelector("#mcAsSig").value,
        signatureHtml: containerEl.querySelector("#mcAsSigHtml").value,
        signatureReplyText: containerEl.querySelector("#mcAsSigReply")?.value || "",
        signatureReplyHtml: containerEl.querySelector("#mcAsSigReplyHtml")?.value || "",
        autoReplyEnabled: containerEl.querySelector("#mcAsAutoOn").checked,
        autoReplySubject: containerEl.querySelector("#mcAsAutoSubj").value.trim(),
        autoReplyBody: containerEl.querySelector("#mcAsAutoBody").value,
        imapHost: acc.imapHost,
        imapPort: acc.imapPort,
        smtpHost: acc.smtpHost,
        smtpPort: acc.smtpPort,
        quotaLimitMb: acc.quotaLimitMb || 1024,
        allowedRoles: ["super_admin", "admin"],
        updatedAt: serverTimestamp(),
      };
      if (state.backendStatus === "online") {
        try {
          await call("saveAccountSettings", {
            accountId: acc.id,
            displayName: patch.displayName,
            department: patch.department,
            defaultReplyTo: patch.defaultReplyTo,
            color: patch.color,
            signatureEnabled: patch.signatureEnabled,
            signatureText: patch.signatureText,
            signatureHtml: patch.signatureHtml,
            signatureReplyText: patch.signatureReplyText,
            signatureReplyHtml: patch.signatureReplyHtml,
            autoReplyEnabled: patch.autoReplyEnabled,
            autoReplySubject: patch.autoReplySubject,
            autoReplyBody: patch.autoReplyBody,
            allowedRoles: patch.allowedRoles,
          });
        } catch (err) {
          return toast(err.message, true);
        }
      } else {
        await setDoc(doc(db, "mailAccountSettings", acc.id), patch, { merge: true });
      }
      await loadExtras(["accounts"]);
      render();
      toast("Hesap ve imza ayarları kaydedildi.");
    });

    containerEl.querySelector("#mcAccPwForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const acc = state.accounts.find((a) => a.id === state.editingAccountId);
      const pw = containerEl.querySelector("#mcAsPw")?.value || "";
      if (!acc || !pw) return;
      try {
        await call("saveAccountCredentials", {
          accountId: acc.id,
          email: acc.email,
          imapHost: containerEl.querySelector("#mcAsImapHost").value.trim(),
          imapPort: Number(containerEl.querySelector("#mcAsImapPort").value || 993),
          smtpHost: containerEl.querySelector("#mcAsSmtpHost").value.trim(),
          smtpPort: Number(containerEl.querySelector("#mcAsSmtpPort").value || 465),
          quotaLimitMb: acc.quotaLimitMb || 1024,
          password: pw,
        });
        containerEl.querySelector("#mcAsPw").value = "";
        toast("IMAP + SMTP doğrulandı ve parola şifreli kasaya kaydedildi.");
        await loadAccounts({ withCounts: true });
      } catch (err) { toast(err.message, true); }
    });
  }

  return {
    async mount(el) {
      containerEl = el;
      startAutoPoll();
      if (!state.initialized) {
        state.initialized = true;
        render();
        await Promise.all([loadExtras(), loadAccounts({ withCounts: true, silent: true })]);
        if (state.backendStatus === "online") await loadMessages({ includeFolders: true });
        else render();
      } else {
        render();
      }
    },
    openCompose,
    getUnreadCount: () => totalUnseenAll(),
    getAccountSummaries: () => state.accounts.map((a) => ({
      id: a.id,
      email: a.email,
      hasCredentials: Boolean(a.hasCredentials),
      unseen: Number(a.summary?.inboxUnseen || 0),
      ok: Boolean(a.summary?.ok),
    })),
    refreshFormsBadge() {
      const btn = containerEl?.querySelector('[data-mc-tab="forms"]');
      if (btn) btn.textContent = `Formlar (${formsCount()})`;
    },
    preloadCounts() {
      // Zero Cloud Function invocation on dashboard login: read cached summary from mailAccountSettings only.
      loadExtras(["accounts"]).then(() => notifyUnread()).catch(() => {});
    },
    dispose() {
      stopAutoPoll();
      if (state.undoTimer) clearInterval(state.undoTimer);
    },
  };
}
