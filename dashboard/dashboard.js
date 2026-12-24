import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore, collection, doc, query, where,
  onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { createMailCenter } from "./mail-center.js?v=4";

const SUPER_ADMIN_EMAILS = new Set(["cebrailkara@gmail.com", "dronurozbay@gmail.com"]);
const ADMIN_EMAILS = new Set(["info@onurozbay.com.tr", "info@onovaakademi.com.tr"]);
const LINKED_GMAIL_MAILBOX = "info@onurozbay.com.tr";
const TENANT_ID = "onurozbay";

const CRM_STATUSES = [
  { value: "new", label: "Yeni Başvuru", badge: "pill-new" },
  { value: "awaiting_contact", label: "İletişim Bekliyor", badge: "pill-warn" },
  { value: "called", label: "Arandı", badge: "pill" },
  { value: "unreachable", label: "Ulaşılamadı", badge: "pill-muted" },
  { value: "informed", label: "Bilgi Verildi", badge: "pill-teal" },
  { value: "proposal_sent", label: "Teklif Gönderildi", badge: "pill" },
  { value: "awaiting_payment", label: "Ödeme Bekleniyor", badge: "pill-warn" },
  { value: "won", label: "Satış Gerçekleşti", badge: "pill-won" },
  { value: "lost", label: "Olumsuz", badge: "pill-danger" },
  { value: "callback_later", label: "Daha Sonra Aranacak", badge: "pill-muted" },
  { value: "spam", label: "Spam", badge: "pill-danger" },
];

const FORM_TYPE_LABELS = {
  contact: "İletişim Formu",
  course_info: "Hizmet Bilgi Talebi",
  callback: "Beni Arayın",
  whatsapp_info: "WhatsApp Talebi",
  corporate_quote: "Kurumsal Teklif",
  dealer_application: "Bayilik Başvurusu",
  instructor_application: "Eğitmen Başvurusu",
  partnership: "İş Ortaklığı",
  certificate_support: "Sertifika Destek",
  technical_support: "Teknik Destek",
  complaint_suggestion: "Şikâyet ve Öneri",
  refund_request: "İade Talebi",
  general_application: "Genel Başvuru",
};

const PRIORITY_META = {
  urgent: { label: "Acil", badge: "pill-danger" },
  high: { label: "Yüksek", badge: "pill-warn" },
  normal: { label: "Normal", badge: "pill-muted" },
  low: { label: "Düşük", badge: "pill-muted" },
};

const QUICK_TAGS = ["Acil", "Kurumsal", "Tekrar Ara", "Teklif Sordu", "Saha Ziyareti"];

const REPLY_TEMPLATES = [
  {
    label: "İlk Dönüş",
    text: (s) => `Merhaba ${s.fullName || ""}, Doç. Dr. Onur Özbay sitesine ${s.referenceNumber ? `(${s.referenceNumber}) ` : ""}ilettiğiniz ${s.courseTitle ? `"${s.courseTitle}" ` : ""}başvurunuz için teşekkür ederiz. Uygun olduğunuzda kısa bilgi paylaşabiliriz.`,
  },
  {
    label: "Hizmet Bilgisi",
    text: (s) => `Merhaba ${s.fullName || ""}, ${s.courseTitle ? `${s.courseTitle} ` : "ilgilendiğiniz hizmet "}hakkında kapsam, süreç ve sonraki adımları paylaşmak isteriz.`,
  },
  {
    label: "Kurumsal Teklif",
    text: (s) => `Merhaba ${s.fullName || ""}, kurumsal hizmet talebiniz (${s.referenceNumber || ""}) için ekibinizdeki katılımcı sayısı ve hedef tarihleri paylaşırsanız size özel teklifimizi hazırlayabiliriz.`,
  },
  {
    label: "Analiz Süreci",
    text: (s) => `Merhaba ${s.fullName || ""}, bina performans analizi; yerinde inceleme, laboratuvar testleri ve mühendislik hesaplarıyla yürütülür. Detaylı bilgi için buradayız.`,
  },
];

const app = getApps().length ? getApp() : initializeApp({
  apiKey: "AIzaSyC6YUuYyNk1g0WBycFXoM-RItwGHcQnh24",
  authDomain: "onova-9bf07.firebaseapp.com",
  projectId: "onova-9bf07",
  appId: "1:60470053748:web:53005fe91d3ba27d0a7a21",
  storageBucket: "onova-9bf07.firebasestorage.app",
  messagingSenderId: "60470053748",
});

const auth = getAuth(app);
auth.languageCode = "tr";
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

let currentUser = null;
let currentIsSuperAdmin = false;
let activeView = "overview";
let overviewRange = "all";
let crmMode = "kanban";
let selectedSubId = null;
let inboxFilterMode = "active"; // active | unread
let submissions = [];
let hasInitialSubsSnapshot = false;
let emailLogs = [];
let hasInitialEmailSnapshot = false;
let mailCenter = null;
let emailTab = "inbound"; // inbound | forms | outbound | setup
let selectedMailId = null;
let emailComposeLead = null;
let profiles = [];
let customCourses = [];
let catalogData = { categories: [], featuredPrograms: [], programs: [] };
let brandSettings = { slogan: "Her An Hazır, Her Durumda Güvende!", email: "info@onurozbay.com.tr", phone: "0532 514 70 63", whatsapp: "905325147063", announcement: "" };
let unsubs = [];

let soundEnabled = localStorage.getItem("oz_dash_sound") !== "off";
let desktopNotifyEnabled = localStorage.getItem("oz_dash_notify") === "on";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const statusMeta = (v) => CRM_STATUSES.find((s) => s.value === v) || CRM_STATUSES[0];
const formTypeLabel = (v) => FORM_TYPE_LABELS[v] || v || "Genel Başvuru";
const priorityMeta = (v) => PRIORITY_META[v] || PRIORITY_META.normal;

function toMs(val) {
  if (!val) return 0;
  if (typeof val.toMillis === "function") return val.toMillis();
  const d = val.toDate ? val.toDate() : new Date(val);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

function fmtDate(val) {
  const ms = toMs(val);
  if (!ms) return "-";
  return new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
}

function fmtDayShort(d) {
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function toInputDateTime(val) {
  if (!val) return "";
  const ms = toMs(val);
  if (!ms) return "";
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toast(msg, err = false) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast show" + (err ? " err" : "");
  clearTimeout(window.__eyDashToast);
  window.__eyDashToast = setTimeout(() => el.classList.remove("show"), 3600);
}

function playAlertChime() {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch {
    // Audio playback may require prior user gesture
  }
}

function sendDesktopAlert(sub) {
  if (!desktopNotifyEnabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    new Notification("Yeni Başvuru — Doç. Dr. Onur Özbay", {
      body: `${sub.fullName || "Yeni kayıt"} • ${sub.courseTitle || formTypeLabel(sub.formType)}`,
      icon: "/icons/icon-192.png",
    });
  } catch {
    // Non-blocking
  }
}

function csvSafe(v) {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[",\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

function exportSubmissionsCsv(list) {
  const rows = list || submissions.filter((x) => !x.isArchived && x.status !== "spam");
  const head = ["BasvuruNo", "AdSoyad", "Telefon", "Eposta", "Sehir", "Egitim", "FormTuru", "Durum", "Oncelik", "Etiketler", "UTM_Source", "UTM_Campaign", "Tarih"];
  const lines = [head.join(",")];
  rows.forEach((s) => {
    lines.push([
      s.referenceNumber, s.fullName, s.phone, s.email, s.city, s.courseTitle,
      formTypeLabel(s.formType), statusMeta(s.status).label, priorityMeta(s.priority).label,
      (s.tags || []).join("; "), s.utmSource || "", s.utmCampaign || "", fmtDate(s.createdAt)
    ].map(csvSafe).join(","));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `onurozbay-basvurular-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast(`${rows.length} kayıt CSV olarak indirildi.`);
}

function updateBadges() {
  const active = submissions.filter((s) => !s.isArchived && s.status !== "spam");
  const unread = active.filter((s) => !s.isRead).length;
  const callbacks = active.filter((s) => (s.callbackAt || s.status === "callback_later") && s.status !== "won" && s.status !== "lost").length;

  const badge = document.getElementById("sbUnread");
  if (badge) {
    badge.textContent = String(unread);
    badge.style.display = unread > 0 ? "inline-flex" : "none";
  }
  const cbBadge = document.getElementById("sbCallbacks");
  if (cbBadge) {
    cbBadge.textContent = String(callbacks);
    cbBadge.style.display = callbacks > 0 ? "inline-flex" : "none";
  }
  const imapUnread = mailCenter ? Number(mailCenter.getUnreadCount() || 0) : 0;
  const unreadEmails = imapUnread + emailLogs.filter((m) => m.direction === "inbound" && !m.isRead && !m.isArchived).length;
  const emBadge = document.getElementById("sbEmailsUnread");
  if (emBadge) {
    emBadge.textContent = String(unreadEmails);
    emBadge.style.display = unreadEmails > 0 ? "inline-flex" : "none";
  }
  const totalUnread = unread + unreadEmails;
  document.title = totalUnread > 0 ? `(${totalUnread}) Yönetim Paneli | Doç. Dr. Onur Özbay` : "Yönetim Paneli | Doç. Dr. Onur Özbay";
}

function filterByRange(list, range) {
  if (range === "all") return list;
  const now = new Date();
  let start = 0;
  if (range === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  } else if (range === "7d") {
    start = now.getTime() - 7 * 86400000;
  } else if (range === "30d") {
    start = now.getTime() - 30 * 86400000;
  } else if (range === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  }
  return list.filter((s) => toMs(s.createdAt) >= start);
}

function generateRefCode() {
  const d = new Date();
  return "OZB-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function startListeners() {
  unsubs.forEach((fn) => fn());
  unsubs = [];
  hasInitialSubsSnapshot = false;
  hasInitialEmailSnapshot = false;
  if (!mailCenter) {
    mailCenter = createMailCenter({
      app,
      db,
      toast,
      getSubmissions: () => submissions,
      getCurrentUser: () => currentUser,
      getIsAdmin: () => currentIsSuperAdmin || ADMIN_EMAILS.has((currentUser?.email || "").toLowerCase()),
      getIsSuperAdmin: () => currentIsSuperAdmin,
      openSubmission: (id) => setView("inbox", { selectedSubId: id }),
      onUnreadChange: () => {
        updateBadges();
        if (activeView === "overview") render();
      },
      onNewMail: ({ count }) => {
        playAlertChime();
        sendDesktopAlert({ fullName: "Kurumsal E-posta", courseTitle: `${count} yeni ileti alındı` });
      },
    });
  }
  mailCenter.preloadCounts();

  const qSubs = query(collection(db, "form_submissions"), where("tenantId", "==", TENANT_ID));
  unsubs.push(onSnapshot(qSubs, (snap) => {
    if (hasInitialSubsSnapshot) {
      snap.docChanges().forEach((chg) => {
        if (chg.type === "added") {
          const d = chg.doc.data();
          if (d && !d.isArchived && d.status !== "spam") {
            toast(`Yeni başvuru: ${d.fullName || "Ziyaretçi"} — ${d.courseTitle || formTypeLabel(d.formType)}`);
            playAlertChime();
            sendDesktopAlert(d);
          }
        }
      });
    }
    hasInitialSubsSnapshot = true;
    submissions = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    updateBadges();
    if (activeView === "emails") mailCenter?.refreshFormsBadge();
    else if (["overview", "inbox", "crm", "callbacks", "archive"].includes(activeView)) render();
  }, () => toast("Başvurular yüklenirken erişim hatası oluştu.", true)));

  const qEmails = query(collection(db, "email_logs"), where("tenantId", "==", TENANT_ID));
  unsubs.push(onSnapshot(qEmails, (snap) => {
    if (hasInitialEmailSnapshot) {
      snap.docChanges().forEach((chg) => {
        if (chg.type === "added") {
          const m = chg.doc.data();
          if (m && m.direction === "inbound" && !m.isArchived) {
            toast(`Yeni e-posta: ${m.subject || "(Konusuz)"} — ${m.from || ""}`);
            playAlertChime();
            sendDesktopAlert({ fullName: m.from || "E-posta", courseTitle: m.subject || "Yeni ileti" });
          }
        }
      });
    }
    hasInitialEmailSnapshot = true;
    emailLogs = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    updateBadges();
    if (activeView === "overview") render();
  }, () => {}));

  const qProf = query(collection(db, "profiles"), where("tenantId", "==", TENANT_ID));
  unsubs.push(onSnapshot(qProf, (snap) => {
    profiles = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt));
    if (["overview", "users"].includes(activeView)) render();
  }, () => {}));

  const qCourses = query(collection(db, "courses"), where("tenantId", "==", TENANT_ID));
  unsubs.push(onSnapshot(qCourses, (snap) => {
    customCourses = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    if (["overview", "courses"].includes(activeView)) render();
  }, () => {}));

  getDoc(doc(db, "settings", "brand")).then((snap) => {
    if (snap.exists()) {
      brandSettings = { ...brandSettings, ...snap.data() };
      if (activeView === "settings") render();
    }
  }).catch(() => {});

  fetch("/catalog-data.json?v=" + Date.now()).then((r) => r.json()).then((d) => {
    catalogData = d;
    if (["overview", "courses", "categories", "seo"].includes(activeView)) render();
  }).catch(() => {});
}

function setView(v, opts = {}) {
  activeView = v;
  if (opts.selectedSubId) selectedSubId = opts.selectedSubId;
  if (opts.inboxFilterMode) inboxFilterMode = opts.inboxFilterMode;
  document.querySelectorAll(".sb-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  const titles = {
    overview: "Genel Bakış",
    inbox: "Gelen Kutusu & Form Mesajları",
    emails: "E-postalar & Mail Kutusu",
    crm: "CRM / Potansiyel Müşteriler",
    callbacks: "Geri Arama Planı",
    archive: "Arşiv & Spam",
    courses: "Hizmet Yönetimi",
    categories: "Kategoriler",
    users: "Kayıtlı Kullanıcılar & Yetkiler",
    seo: "SEO & GEO Merkezi",
    notifications: "Bildirim & Ses Ayarları",
    settings: "Site Ayarları",
  };
  document.getElementById("tbTitle").textContent = titles[v] || "Yönetim Paneli";
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sbBackdrop").classList.remove("open");
  render();
}

function render() {
  const el = document.getElementById("content");
  if (!el) return;
  if (activeView === "overview") return renderOverview(el);
  if (activeView === "inbox") return renderInbox(el);
  if (activeView === "emails") return mailCenter ? mailCenter.mount(el) : renderEmails(el);
  if (activeView === "crm") return renderCrm(el);
  if (activeView === "callbacks") return renderCallbacks(el);
  if (activeView === "archive") return renderArchive(el);
  if (activeView === "courses") return renderCourses(el);
  if (activeView === "categories") return renderCategories(el);
  if (activeView === "users") return renderUsers(el);
  if (activeView === "seo") return renderSeoGeo(el);
  if (activeView === "notifications") return renderNotifications(el);
  if (activeView === "settings") return renderSettings(el);
}

function buildBarList(pairs, colorClass = "") {
  if (!pairs.length) return `<div class="empty-state" style="padding:18px;">Henüz veri yok.</div>`;
  const max = Math.max(...pairs.map((p) => p[1]), 1);
  return pairs.map(([label, val]) => `
    <div class="bar-row">
      <div class="bar-label" title="${esc(label)}">${esc(label)}</div>
      <div class="bar-track"><div class="bar-fill ${colorClass}" style="width:${Math.round((val / max) * 100)}%"></div></div>
      <div class="bar-num">${val}</div>
    </div>
  `).join("");
}

function countBy(list, fn) {
  const map = new Map();
  list.forEach((item) => {
    const k = fn(item);
    if (!k) return;
    map.set(k, (map.get(k) || 0) + 1);
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

function renderOverview(el) {
  const allActive = submissions.filter((s) => !s.isArchived && s.status !== "spam");
  const scoped = filterByRange(allActive, overviewRange);
  const unread = allActive.filter((s) => !s.isRead).length;
  const fresh = scoped.filter((s) => s.status === "new").length;
  const won = scoped.filter((s) => s.status === "won").length;
  const conv = scoped.length ? Math.round((won / scoped.length) * 100) : 0;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayCount = allActive.filter((s) => toMs(s.createdAt) >= todayStart.getTime()).length;
  const dueCallbacks = allActive.filter((s) => (s.callbackAt || s.status === "callback_later") && s.status !== "won" && s.status !== "lost");
  const totalCatalog = (catalogData.featuredPrograms?.length || 0) + (catalogData.programs?.length || 0) + customCourses.length;

  // 14-day series
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push({ label: fmtDayShort(d), start: d.getTime(), end: d.getTime() + 86400000, count: 0 });
  }
  allActive.forEach((s) => {
    const t = toMs(s.createdAt);
    const slot = days.find((dy) => t >= dy.start && t < dy.end);
    if (slot) slot.count++;
  });
  const maxDay = Math.max(...days.map((d) => d.count), 1);

  const byFormType = countBy(scoped, (s) => formTypeLabel(s.formType)).slice(0, 6);
  const byCourse = countBy(scoped, (s) => s.courseTitle || "Genel Bilgi").slice(0, 6);
  const byCity = countBy(scoped, (s) => (s.city || "").trim()).slice(0, 6);
  const byStatus = CRM_STATUSES.filter((st) => st.value !== "spam").map((st) => [st.label, scoped.filter((x) => x.status === st.value).length]).filter((x) => x[1] > 0);

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Genel Bakış</h1><p>Tüm sayılar canlı veritabanı kayıtlarından anlık hesaplanır.</p></div>
      <div class="head-actions">
        <div class="range-pills">
          ${[["all", "Tümü"], ["today", "Bugün"], ["7d", "7 Gün"], ["30d", "30 Gün"], ["month", "Bu Ay"]].map(([k, lbl]) =>
            `<button class="r-pill ${overviewRange === k ? "active" : ""}" data-range="${k}">${lbl}</button>`
          ).join("")}
        </div>
        <button class="btn btn-outline btn-sm" id="ovCsvBtn">CSV İndir</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi clickable" id="kpiTotal"><div class="kpi-label">Toplam Başvuru</div><div class="kpi-val">${scoped.length}</div><div class="kpi-sub">${fresh} yeni başvuru</div></div>
      <div class="card kpi clickable" id="kpiUnread"><div class="kpi-label">Okunmamış Mesaj</div><div class="kpi-val" style="color:${unread > 0 ? "#2563EB" : "#0B2239"}">${unread}</div><div class="kpi-sub">Anlık bildirim ${soundEnabled ? "sesli" : "sessiz"}</div></div>
      <div class="card kpi"><div class="kpi-label">Bugün Gelen</div><div class="kpi-val">${todayCount}</div><div class="kpi-sub">Canlı form akışı</div></div>
      <div class="card kpi clickable" id="kpiCallbacks"><div class="kpi-label">Bekleyen Geri Arama</div><div class="kpi-val" style="color:${dueCallbacks.length > 0 ? "#D97706" : "#0B2239"}">${dueCallbacks.length}</div><div class="kpi-sub">Planlanan aramalar</div></div>
      <div class="card kpi clickable" id="kpiWon"><div class="kpi-label">Satışa Dönüşen</div><div class="kpi-val" style="color:#16A34A">${won}</div><div class="kpi-sub">Dönüşüm oranı: %${conv}</div></div>
      <div class="card kpi clickable" id="kpiUsers"><div class="kpi-label">Kayıtlı Kullanıcı</div><div class="kpi-val">${profiles.length}</div><div class="kpi-sub">Google girişli profiller</div></div>
      <div class="card kpi clickable" id="kpiCourses"><div class="kpi-label">Hizmet Başlığı</div><div class="kpi-val">${totalCatalog.toLocaleString("tr-TR")}</div><div class="kpi-sub">${customCourses.length} panelden eklenen</div></div>
      <div class="card kpi clickable" id="kpiEmails"><div class="kpi-label">Kurumsal E-posta</div><div class="kpi-val" style="color:${(mailCenter?.getUnreadCount() || 0) > 0 ? "#2563EB" : "#0B2239"}">${mailCenter ? mailCenter.getUnreadCount() : emailLogs.filter((m) => m.direction === "inbound" && !m.isRead && !m.isArchived).length}</div><div class="kpi-sub">${(() => { const accs = mailCenter?.getAccountSummaries() || []; const ready = accs.filter((a) => a.hasCredentials && a.ok).length; return accs.length ? `${ready}/${accs.length} hesap bağlı • canlı IMAP` : `${emailLogs.filter((m) => !m.isArchived).length} kayıtlı ileti`; })()}</div></div>
    </div>

    <div class="charts-grid">
      <div class="card">
        <div class="card-head"><h3>Son 14 Günlük Başvuru Akışı</h3><span class="pill pill-muted">${allActive.length} toplam</span></div>
        <div class="chart-body">
          <div class="col-chart">
            ${days.map((d) => `
              <div class="col-bar-wrap" title="${d.label}: ${d.count} başvuru">
                <span class="col-val">${d.count > 0 ? d.count : ""}</span>
                <div class="col-bar" style="height:${Math.max(d.count > 0 ? 12 : 3, Math.round((d.count / maxDay) * 116))}px;opacity:${d.count > 0 ? "1" : ".22"};"></div>
                <span class="col-lbl">${d.label.slice(0, 5)}</span>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Form Türüne Göre Dağılım</h3></div>
        <div class="chart-body">${buildBarList(byFormType, "teal")}</div>
      </div>
    </div>

    <div class="charts-grid-3">
      <div class="card">
        <div class="card-head"><h3>CRM Aşama Hunisi</h3></div>
        <div class="chart-body">${buildBarList(byStatus, "green")}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>En Çok Talep Alan Hizmetler</h3></div>
        <div class="chart-body">${buildBarList(byCourse)}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Şehir Dağılımı</h3></div>
        <div class="chart-body">${buildBarList(byCity, "teal")}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h3>Son Form Mesajları</h3>
        <button class="btn btn-primary btn-sm" id="ovGoInbox">Tüm Gelen Kutusu →</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>No</th><th>Ad Soyad</th><th>Telefon</th><th>Form</th><th>Hizmet / Konu</th><th>Durum</th><th>Tarih</th></tr></thead>
          <tbody>
            ${allActive.slice(0, 10).map((s) => `
              <tr class="row-click" data-open-sub="${esc(s.id)}">
                <td><code>${esc(s.referenceNumber || "-")}</code></td>
                <td><strong style="color:${!s.isRead ? "#2563EB" : "#0B2239"}">${!s.isRead ? "● " : ""}${esc(s.fullName)}</strong></td>
                <td>${esc(s.phone || "-")}</td>
                <td><span class="pill pill-muted">${esc(formTypeLabel(s.formType))}</span></td>
                <td>${esc(s.courseTitle || "Genel")}</td>
                <td><span class="pill ${statusMeta(s.status).badge}">${statusMeta(s.status).label}</span></td>
                <td>${fmtDate(s.createdAt)}</td>
              </tr>`).join("") || `<tr><td colspan="7" class="empty-state">Henüz form başvurusu yok. Sitedeki formlar doldurulduğunda anında buraya düşer.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;

  el.querySelectorAll("[data-range]").forEach((b) => b.addEventListener("click", () => { overviewRange = b.dataset.range; renderOverview(el); }));
  document.getElementById("ovGoInbox")?.addEventListener("click", () => setView("inbox"));
  document.getElementById("kpiTotal")?.addEventListener("click", () => setView("inbox", { inboxFilterMode: "active" }));
  document.getElementById("kpiUnread")?.addEventListener("click", () => setView("inbox", { inboxFilterMode: "unread" }));
  document.getElementById("kpiCallbacks")?.addEventListener("click", () => setView("callbacks"));
  document.getElementById("kpiWon")?.addEventListener("click", () => setView("crm"));
  document.getElementById("kpiUsers")?.addEventListener("click", () => setView("users"));
  document.getElementById("kpiCourses")?.addEventListener("click", () => setView("courses"));
  document.getElementById("kpiEmails")?.addEventListener("click", () => setView("emails"));
  document.getElementById("ovCsvBtn")?.addEventListener("click", () => exportSubmissionsCsv(scoped));
  el.querySelectorAll("[data-open-sub]").forEach((tr) => {
    tr.addEventListener("click", async () => {
      const id = tr.dataset.openSub;
      const item = submissions.find((x) => x.id === id);
      if (item && !item.isRead) {
        updateDoc(doc(db, "form_submissions", id), { isRead: true, updatedAt: serverTimestamp() }).catch(() => {});
      }
      setView("inbox", { selectedSubId: id });
    });
  });
}

function getNotes(sel) {
  if (Array.isArray(sel.notes) && sel.notes.length) return sel.notes;
  if (sel.staffNote) return [{ text: sel.staffNote, author: "Yönetici", at: sel.updatedAt ? fmtDate(sel.updatedAt) : "" }];
  return [];
}

function renderInbox(el) {
  const qVal = (window.__inboxQ || "").toLocaleLowerCase("tr-TR");
  const stVal = window.__inboxSt || "";
  const ftVal = window.__inboxFt || "";
  const prVal = window.__inboxPr || "";

  const filtered = submissions.filter((s) => {
    if (s.isArchived || s.status === "spam") return false;
    if (inboxFilterMode === "unread" && s.isRead) return false;
    if (stVal && s.status !== stVal) return false;
    if (ftVal && s.formType !== ftVal) return false;
    if (prVal && (s.priority || "normal") !== prVal) return false;
    if (qVal && !`${s.fullName} ${s.phone} ${s.email} ${s.city} ${s.referenceNumber} ${s.courseTitle} ${s.message}`.toLocaleLowerCase("tr-TR").includes(qVal)) return false;
    return true;
  });

  const sel = filtered.find((x) => x.id === selectedSubId) || filtered[0] || null;
  if (sel) selectedSubId = sel.id;
  const unreadTotal = submissions.filter((s) => !s.isArchived && s.status !== "spam" && !s.isRead).length;
  const notes = sel ? getNotes(sel) : [];
  const tags = sel && Array.isArray(sel.tags) ? sel.tags : [];

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Gelen Kutusu</h1><p>Canlı senkronize form başvuruları (${filtered.length} kayıt gösteriliyor).</p></div>
      <div class="head-actions">
        <button class="r-pill ${inboxFilterMode === "active" ? "active" : ""}" id="inbTabAll">Tümü</button>
        <button class="r-pill ${inboxFilterMode === "unread" ? "active" : ""}" id="inbTabUnread">Okunmamış (${unreadTotal})</button>
        <button class="btn btn-outline btn-sm" id="csvExportBtn">CSV İndir</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div class="toolbar">
        <input id="inbSearch" class="input" style="max-width:260px;" placeholder="Ad, telefon, başvuru no, mesaj ara..." value="${esc(window.__inboxQ || "")}" />
        <select id="inbFormType" class="select" style="max-width:190px;">
          <option value="">Tüm Form Türleri</option>
          ${Object.entries(FORM_TYPE_LABELS).map(([k, lbl]) => `<option value="${k}" ${ftVal === k ? "selected" : ""}>${lbl}</option>`).join("")}
        </select>
        <select id="inbStatus" class="select" style="max-width:190px;">
          <option value="">Tüm Durumlar</option>
          ${CRM_STATUSES.filter((s) => s.value !== "spam").map((s) => `<option value="${s.value}" ${stVal === s.value ? "selected" : ""}>${s.label}</option>`).join("")}
        </select>
        <select id="inbPriority" class="select" style="max-width:145px;">
          <option value="">Tüm Öncelikler</option>
          ${Object.entries(PRIORITY_META).map(([k, m]) => `<option value="${k}" ${prVal === k ? "selected" : ""}>${m.label}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="inbox-grid">
      <div class="card inbox-list">
        ${filtered.map((s) => `
          <button class="inbox-item ${sel?.id === s.id ? "active" : ""} ${!s.isRead ? "unread" : ""}" data-sid="${esc(s.id)}">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
              <strong class="ii-name" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.fullName)}</strong>
              <span class="pill ${statusMeta(s.status).badge}">${statusMeta(s.status).label}</span>
            </div>
            <div style="font-size:11.5px;color:#475569;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.courseTitle || formTypeLabel(s.formType))}</div>
            <div style="display:flex;justify-content:space-between;gap:6px;font-size:11px;color:#94A3B8;margin-top:4px;">
              <span>${esc(s.referenceNumber || "-")} • ${esc(formTypeLabel(s.formType))}</span>
              <span>${fmtDate(s.createdAt).slice(0, 10)}</span>
            </div>
          </button>`).join("") || `<div class="empty-state">Bu filtreye uygun başvuru yok.</div>`}
      </div>

      <div class="card inbox-detail">
        ${sel ? `
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:14px;border-bottom:1px solid #E2E8F0;align-items:flex-start;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <h2 style="font-size:20px;color:#0B2239;">${esc(sel.fullName)}</h2>
                <span class="pill ${priorityMeta(sel.priority).badge}">${priorityMeta(sel.priority).label}</span>
                ${!sel.isRead ? `<span class="pill pill-new">Okunmadı</span>` : ""}
              </div>
              <div style="font-size:12px;color:#64748B;margin-top:3px;"><code>${esc(sel.referenceNumber || "-")}</code> • ${esc(formTypeLabel(sel.formType))} • ${fmtDate(sel.createdAt)}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select id="detStatus" class="select" style="width:185px;">
                ${CRM_STATUSES.map((s) => `<option value="${s.value}" ${sel.status === s.value ? "selected" : ""}>${s.label}</option>`).join("")}
              </select>
              <select id="detPriority" class="select" style="width:120px;">
                ${Object.entries(PRIORITY_META).map(([k, m]) => `<option value="${k}" ${(sel.priority || "normal") === k ? "selected" : ""}>${m.label}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="meta-grid">
            <div class="meta-box"><span>Telefon</span><strong>${esc(sel.phone || "-")}</strong></div>
            <div class="meta-box"><span>E-posta</span><strong>${esc(sel.email || "-")}</strong></div>
            <div class="meta-box"><span>Şehir</span><strong>${esc(sel.city || "-")}</strong></div>
            <div class="meta-box"><span>Hizmet / Konu</span><strong>${esc(sel.courseTitle || "-")}</strong></div>
            <div class="meta-box"><span>Geri Arama</span><strong>${sel.callbackAt ? fmtDate(sel.callbackAt) : "Planlanmadı"}</strong></div>
            <div class="meta-box"><span>KVKK &amp; Kaynak</span><strong>${sel.kvkkConsent ? "Onaylı" : "-"} ${sel.utmSource ? "• " + esc(sel.utmSource) : ""}</strong></div>
          </div>

          ${sel.message ? `<div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;font-size:13px;line-height:1.55;margin-bottom:14px;"><strong>Mesaj:</strong> ${esc(sel.message)}</div>` : ""}

          ${(sel.pageUrl || sel.utmCampaign || sel.referrer) ? `
            <div style="font-size:11.5px;color:#64748B;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:10px;">
              ${sel.pageUrl ? `<span>Sayfa: <code>${esc(String(sel.pageUrl).slice(0, 70))}</code></span>` : ""}
              ${sel.utmCampaign ? `<span>Kampanya: <code>${esc(sel.utmCampaign)}</code></span>` : ""}
              ${sel.utmMedium ? `<span>Mecra: <code>${esc(sel.utmMedium)}</code></span>` : ""}
            </div>` : ""}

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
            ${sel.phone ? `<a class="btn btn-outline btn-sm" href="tel:${esc(sel.phone)}">Ara</a>` : ""}
            ${sel.phone ? `<a id="btnWaReply" class="btn btn-teal btn-sm" target="_blank" rel="noopener" href="https://wa.me/${esc(String(sel.phone).replace(/\D/g, "").replace(/^0/, "90"))}?text=${encodeURIComponent(REPLY_TEMPLATES[0].text(sel))}">WhatsApp</a>` : ""}
            ${sel.email ? `<button id="btnMailReply" type="button" class="btn btn-primary btn-sm">E-posta Yaz &amp; Kaydet</button>` : ""}
            <button class="btn btn-outline btn-sm" id="btnToggleRead">${sel.isRead ? "Okunmadı İşaretle" : "Okundu İşaretle"}</button>
            <button class="btn btn-outline btn-sm" id="btnArchive">Arşivle</button>
            <button class="btn btn-danger btn-sm" id="btnSpam">Spam</button>
            <button class="btn btn-danger btn-sm" id="btnDelete">Sil</button>
          </div>

          <div class="form-grid" style="padding:14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:14px;">
            <div class="field">
              <label>Geri Arama Hatırlatması</label>
              <div style="display:flex;gap:6px;">
                <input id="detCallback" type="datetime-local" class="input" value="${toInputDateTime(sel.callbackAt)}" />
                <button id="btnSaveCallback" class="btn btn-navy btn-sm" type="button">Planla</button>
              </div>
            </div>
            <div class="field">
              <label>Hazır Cevap Şablonu (Panoya Kopyala &amp; WA/Mail Güncelle)</label>
              <select id="detTemplate" class="select">
                <option value="">Şablon seçin...</option>
                ${REPLY_TEMPLATES.map((t, i) => `<option value="${i}">${t.label}</option>`).join("")}
              </select>
            </div>
            <div class="field" style="grid-column:1/-1;">
              <label>Etiketler</label>
              <div class="tag-row">
                ${QUICK_TAGS.map((tg) => `<button type="button" class="tag-chip ${tags.includes(tg) ? "active" : ""}" data-tag="${esc(tg)}">${esc(tg)}</button>`).join("")}
              </div>
            </div>
          </div>

          <div class="field">
            <label>Görüşme Geçmişi &amp; Notlar (${notes.length})</label>
            <div style="display:flex;gap:8px;align-items:flex-start;">
              <textarea id="detNote" class="textarea" style="min-height:62px;" placeholder="Yeni görüşme notu ekleyin..."></textarea>
              <button class="btn btn-navy btn-sm" style="min-height:62px;" id="btnAddNote" type="button">Not Ekle</button>
            </div>
            <div class="note-list">
              ${notes.slice().reverse().map((n) => `
                <div class="note-item">
                  <div>${esc(n.text)}</div>
                  <div class="note-item-meta"><span>${esc(n.author || "Yönetici")}</span><span>${esc(n.at || "")}</span></div>
                </div>
              `).join("") || `<div style="font-size:12px;color:#64748B;padding:6px 0;">Henüz dahili not eklenmemiş.</div>`}
            </div>
          </div>
        ` : `<div class="empty-state">İncelemek için soldan bir form başvurusu seçin.</div>`}
      </div>
    </div>
  `;

  document.getElementById("inbTabAll")?.addEventListener("click", () => { inboxFilterMode = "active"; renderInbox(el); });
  document.getElementById("inbTabUnread")?.addEventListener("click", () => { inboxFilterMode = "unread"; renderInbox(el); });
  document.getElementById("csvExportBtn")?.addEventListener("click", () => exportSubmissionsCsv(filtered));

  document.getElementById("inbSearch")?.addEventListener("input", (e) => {
    window.__inboxQ = e.target.value;
    const pos = e.target.selectionStart ?? window.__inboxQ.length;
    renderInbox(el);
    const next = document.getElementById("inbSearch");
    if (next) { next.focus(); next.setSelectionRange(pos, pos); }
  });
  document.getElementById("inbFormType")?.addEventListener("change", (e) => { window.__inboxFt = e.target.value; renderInbox(el); });
  document.getElementById("inbStatus")?.addEventListener("change", (e) => { window.__inboxSt = e.target.value; renderInbox(el); });
  document.getElementById("inbPriority")?.addEventListener("change", (e) => { window.__inboxPr = e.target.value; renderInbox(el); });

  el.querySelectorAll("[data-sid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      selectedSubId = btn.dataset.sid;
      const item = submissions.find((x) => x.id === selectedSubId);
      if (item && !item.isRead) {
        await updateDoc(doc(db, "form_submissions", item.id), { isRead: true, updatedAt: serverTimestamp() });
      }
      renderInbox(el);
    });
  });

  if (sel) {
    document.getElementById("detStatus")?.addEventListener("change", async (e) => {
      await updateDoc(doc(db, "form_submissions", sel.id), { status: e.target.value, isRead: true, updatedAt: serverTimestamp() });
      toast("Durum güncellendi.");
    });
    document.getElementById("detPriority")?.addEventListener("change", async (e) => {
      await updateDoc(doc(db, "form_submissions", sel.id), { priority: e.target.value, updatedAt: serverTimestamp() });
      toast("Öncelik güncellendi.");
    });
    document.getElementById("btnToggleRead")?.addEventListener("click", async () => {
      await updateDoc(doc(db, "form_submissions", sel.id), { isRead: !sel.isRead, updatedAt: serverTimestamp() });
      toast(!sel.isRead ? "Okundu olarak işaretlendi." : "Okunmadı olarak işaretlendi.");
    });
    document.getElementById("btnSaveCallback")?.addEventListener("click", async () => {
      const val = document.getElementById("detCallback").value;
      await updateDoc(doc(db, "form_submissions", sel.id), {
        callbackAt: val ? new Date(val).toISOString() : "",
        status: val && sel.status === "new" ? "callback_later" : sel.status,
        updatedAt: serverTimestamp(),
      });
      toast(val ? "Geri arama planlandı." : "Geri arama temizlendi.");
    });
    document.getElementById("btnMailReply")?.addEventListener("click", () => {
      const tplVal = document.getElementById("detTemplate")?.value;
      const bodyTxt = tplVal !== "" && tplVal !== undefined ? REPLY_TEMPLATES[Number(tplVal)].text(sel) : REPLY_TEMPLATES[0].text(sel);
      if (mailCenter) {
        mailCenter.openCompose({
          to: sel.email,
          subject: `${sel.courseTitle || "Doç. Dr. Onur Özbay"} — ${sel.referenceNumber || "Bilgi Talebiniz"}`,
          body: bodyTxt,
        });
      } else {
        openEmailComposer({
          to: sel.email,
          ref: sel.referenceNumber || "",
          subject: `${sel.courseTitle || "Doç. Dr. Onur Özbay"} — ${sel.referenceNumber || "Bilgi Talebiniz"}`,
          body: bodyTxt,
        });
      }
    });
    document.getElementById("detTemplate")?.addEventListener("change", (e) => {
      const idx = e.target.value;
      if (idx === "") return;
      const txt = REPLY_TEMPLATES[Number(idx)].text(sel);
      navigator.clipboard?.writeText(txt).catch(() => {});
      const wa = document.getElementById("btnWaReply");
      if (wa && sel.phone) {
        wa.href = `https://wa.me/${String(sel.phone).replace(/\D/g, "").replace(/^0/, "90")}?text=${encodeURIComponent(txt)}`;
      }
      toast("Şablon panoya kopyalandı ve WhatsApp bağlantısı güncellendi.");
    });
    el.querySelectorAll("[data-tag]").forEach((tgBtn) => {
      tgBtn.addEventListener("click", async () => {
        const tg = tgBtn.dataset.tag;
        const nextTags = tags.includes(tg) ? tags.filter((x) => x !== tg) : [...tags, tg];
        await updateDoc(doc(db, "form_submissions", sel.id), { tags: nextTags, updatedAt: serverTimestamp() });
      });
    });
    document.getElementById("btnAddNote")?.addEventListener("click", async () => {
      const noteText = document.getElementById("detNote").value.trim();
      if (!noteText) return;
      const nextNotes = [
        ...getNotes(sel),
        { text: noteText, author: currentUser?.displayName || currentUser?.email || "Süper Admin", at: fmtDate(new Date()) },
      ];
      await updateDoc(doc(db, "form_submissions", sel.id), { notes: nextNotes, staffNote: noteText, updatedAt: serverTimestamp() });
      toast("Not görüşme geçmişine eklendi.");
    });
    document.getElementById("btnArchive")?.addEventListener("click", async () => {
      await updateDoc(doc(db, "form_submissions", sel.id), { isArchived: true, updatedAt: serverTimestamp() });
      selectedSubId = null;
      toast("Başvuru arşivlendi.");
    });
    document.getElementById("btnSpam")?.addEventListener("click", async () => {
      await updateDoc(doc(db, "form_submissions", sel.id), { status: "spam", updatedAt: serverTimestamp() });
      selectedSubId = null;
      toast("Spam olarak işaretlendi.");
    });
    document.getElementById("btnDelete")?.addEventListener("click", async () => {
      if (!confirm(`${sel.fullName} kaydını kalıcı olarak silmek istediğinize emin misiniz?`)) return;
      await deleteDoc(doc(db, "form_submissions", sel.id));
      selectedSubId = null;
      toast("Kayıt kalıcı olarak silindi.");
    });
  }
}

function openEmailComposer(opts = {}) {
  emailComposeLead = opts;
  document.getElementById("emTo").value = opts.to || "";
  document.getElementById("emRef").value = opts.ref || "";
  document.getElementById("emSubject").value = opts.subject || "";
  document.getElementById("emBody").value = opts.body || "";
  document.getElementById("emTemplate").value = "";
  document.getElementById("emailComposeModal")?.classList.add("open");
}

function exportEmailsCsv(list) {
  const head = ["Yon", "Kimden", "Alici", "Konu", "Durum", "BasvuruNo", "Tarih"];
  const lines = [head.join(",")];
  list.forEach((m) => {
    lines.push([m.direction || "outbound", m.from || "", m.to || m.recipient || "", m.subject || "", m.status || "", m.referenceNumber || "", fmtDate(m.createdAt)].map(csvSafe).join(","));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `onurozbay-epostalar-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast(`${list.length} e-posta kaydı CSV olarak indirildi.`);
}

function renderEmails(el) {
  const qVal = (window.__emQ || "").toLocaleLowerCase("tr-TR");
  const boxFilter = window.__emBox || "";
  const inboundAll = emailLogs.filter((m) => m.direction === "inbound" && !m.isArchived);
  const inbound = boxFilter ? inboundAll.filter((m) => String(m.mailbox || m.to || "").toLowerCase().includes(boxFilter)) : inboundAll;
  const outbound = emailLogs.filter((m) => m.direction !== "inbound" && !m.isArchived);
  const formMails = submissions.filter((s) => !s.isArchived && s.status !== "spam" && String(s.email || "").trim().length > 3);
  const unreadInbound = inboundAll.filter((m) => !m.isRead).length;
  const mailboxLabel = (m) => {
    const raw = String(m.mailbox || m.to || "").toLowerCase();
    if (raw.includes("iletisim@")) return "iletisim@";
    if (raw.includes("info@")) return "info@";
    if (raw.includes("dronurozbay@")) return "gmail";
    return m.provider === "kurumsal_imap" ? "kurumsal" : (m.provider === "gmail_apps_script" ? "gmail" : "");
  };

  const filterMail = (list) => qVal ? list.filter((m) => `${m.from || ""} ${m.to || m.recipient || ""} ${m.subject || ""} ${m.body || ""} ${m.referenceNumber || ""}`.toLocaleLowerCase("tr-TR").includes(qVal)) : list;
  const activeList = emailTab === "inbound" ? filterMail(inbound) : emailTab === "outbound" ? filterMail(outbound) : [];
  const filteredForms = qVal ? formMails.filter((s) => `${s.fullName || ""} ${s.email || ""} ${s.courseTitle || ""} ${s.message || ""} ${s.referenceNumber || ""}`.toLocaleLowerCase("tr-TR").includes(qVal)) : formMails;

  const selMail = (emailTab === "inbound" || emailTab === "outbound")
    ? (activeList.find((x) => x.id === selectedMailId) || activeList[0] || null)
    : null;
  if (selMail) selectedMailId = selMail.id;

  const webhookSchema = JSON.stringify({
    tenantId: "onurozbay",
    direction: "inbound",
    from: "ad.soyad@ornek.com",
    to: brandSettings.email || "dronurozbay@gmail.com",
    subject: "Hizmet hakkında soru",
    body: "Merhaba, bina performans analizi hakkında bilgi alabilir miyim?",
    status: "received",
    isRead: false,
    isArchived: false,
    provider: "inbound_webhook",
    referenceNumber: "",
  }, null, 2);

  el.innerHTML = `
    <div class="page-head">
      <div><h1>E-postalar &amp; Mail Kutusu</h1><p>Gelen/giden e-posta kayıtları, form e-postaları ve bağlantı durumu.</p></div>
      <div class="head-actions">
        <button class="btn btn-primary btn-sm" id="emNewBtn">+ E-posta Hazırla</button>
        <button class="btn btn-outline btn-sm" id="emCsvBtn">CSV İndir</button>
      </div>
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      <button class="r-pill ${emailTab === "inbound" ? "active" : ""}" data-emtab="inbound">Gelen E-postalar (${inboundAll.length}${unreadInbound ? " • " + unreadInbound + " yeni" : ""})</button>
      <button class="r-pill ${emailTab === "forms" ? "active" : ""}" data-emtab="forms">Formlardan Gelenler (${formMails.length})</button>
      <button class="r-pill ${emailTab === "outbound" ? "active" : ""}" data-emtab="outbound">Giden / Kayıtlı (${outbound.length})</button>
      <button class="r-pill ${emailTab === "setup" ? "active" : ""}" data-emtab="setup">Bağlantı &amp; Kurulum</button>
    </div>

    ${(emailTab === "inbound" || emailTab === "outbound") ? `
      <div class="card" style="margin-bottom:14px;">
        <div class="toolbar">
          <input id="emSearch" class="input" style="max-width:300px;" placeholder="Gönderen, alıcı, konu veya içerik ara..." value="${esc(window.__emQ || "")}" />
          ${emailTab === "inbound" ? `
            <select id="emBoxFilter" class="select" style="max-width:250px;">
              <option value="">Tüm Posta Kutuları</option>
              <option value="dronurozbay@gmail.com" ${boxFilter === "dronurozbay@gmail.com" ? "selected" : ""}>dronurozbay@gmail.com</option>
              <option value="info@onova.com.tr" ${boxFilter === "info@onova.com.tr" ? "selected" : ""}>info@onova.com.tr</option>
              <option value="dronurozbay@gmail.com" ${boxFilter === "dronurozbay@gmail.com" ? "selected" : ""}>dronurozbay@gmail.com</option>
            </select>` : ""}
        </div>
      </div>
      <div class="inbox-grid">
        <div class="card inbox-list">
          ${activeList.map((m) => `
            <button class="inbox-item ${selMail?.id === m.id ? "active" : ""} ${emailTab === "inbound" && !m.isRead ? "unread" : ""}" data-mid="${esc(m.id)}">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong class="ii-name" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(emailTab === "inbound" ? (m.from || "Bilinmeyen Gönderen") : (m.to || m.recipient || "-"))}</strong>
                <span class="pill ${m.status === "received" ? "pill-new" : m.status === "sent" ? "pill-won" : "pill-muted"}">${esc(mailboxLabel(m) || (m.status === "received" ? "Gelen" : m.status === "opened_in_mail_client" ? "İstemcide Açıldı" : "Kayıt"))}</span>
              </div>
              <div style="font-size:12px;color:#0B2239;font-weight:600;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(m.subject || "(Konusuz)")}</div>
              <div style="font-size:11px;color:#94A3B8;margin-top:3px;">${fmtDate(m.createdAt)}</div>
            </button>`).join("") || `
            <div class="empty-state">
              ${emailTab === "inbound"
                ? `<strong>Bu kutuda henüz gelen e-posta yok.</strong><div style="margin-top:6px;">Kurumsal kutular (<code>iletisim@</code>, <code>info@</code>) IMAP doğrulamasından geçti. Yeni e-posta geldiğinde senkron betiği üzerinden buraya düşer. Sitedeki formlardan gelen mesajları ise anlık olarak <strong>Gelen Kutusu</strong> ve <strong>Formlardan Gelenler</strong> sekmesinde görebilirsiniz.</div>`
                : `<strong>Henüz giden veya kayıtlı e-posta yok.</strong><div style="margin-top:6px;">Yukarıdaki <strong>+ E-posta Hazırla</strong> butonundan yanıt oluşturup kaydedebilirsiniz.</div>`}
            </div>`}
        </div>
        <div class="card inbox-detail">
          ${selMail ? `
            <div style="padding-bottom:14px;border-bottom:1px solid #E2E8F0;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div>
                <h2 style="font-size:19px;color:#0B2239;">${esc(selMail.subject || "(Konusuz)")}</h2>
                <div style="font-size:12px;color:#64748B;margin-top:4px;">${fmtDate(selMail.createdAt)} ${selMail.referenceNumber ? `• <code>${esc(selMail.referenceNumber)}</code>` : ""}</div>
              </div>
              <span class="pill pill-muted">${esc(selMail.provider || "manual")}</span>
            </div>
            <div class="meta-grid" style="grid-template-columns:repeat(2,1fr);">
              <div class="meta-box"><span>Kimden</span><strong>${esc(selMail.from || brandSettings.email || "-")}</strong></div>
              <div class="meta-box"><span>Alıcı</span><strong>${esc(selMail.to || selMail.recipient || "-")}</strong></div>
            </div>
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px;font-size:13.5px;line-height:1.65;white-space:pre-wrap;margin-bottom:16px;">${esc(selMail.body || selMail.error_message || "(İçerik metni bulunmuyor)")}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="emReplyBtn">Yanıtla</button>
              ${emailTab === "inbound" ? `<button class="btn btn-outline btn-sm" id="emToggleReadBtn">${selMail.isRead ? "Okunmadı İşaretle" : "Okundu İşaretle"}</button>` : ""}
              <button class="btn btn-outline btn-sm" id="emArchiveBtn">Arşivle</button>
              ${currentIsSuperAdmin ? `<button class="btn btn-danger btn-sm" id="emDeleteBtn">Sil</button>` : ""}
            </div>
          ` : `<div class="empty-state">Detay görmek için soldan bir e-posta seçin.</div>`}
        </div>
      </div>
    ` : emailTab === "forms" ? `
      <div class="card">
        <div class="toolbar">
          <input id="emSearch" class="input" style="max-width:340px;" placeholder="Ad, e-posta, hizmet veya mesaj ara..." value="${esc(window.__emQ || "")}" />
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No</th><th>Gönderen</th><th>E-posta</th><th>Hizmet / Konu</th><th>Mesaj Özeti</th><th>Tarih</th><th>İşlem</th></tr></thead>
            <tbody>
              ${filteredForms.map((s) => `
                <tr>
                  <td><code>${esc(s.referenceNumber || "-")}</code></td>
                  <td><strong>${esc(s.fullName)}</strong></td>
                  <td>${esc(s.email)}</td>
                  <td>${esc(s.courseTitle || formTypeLabel(s.formType))}</td>
                  <td style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.message || "-")}</td>
                  <td>${fmtDate(s.createdAt)}</td>
                  <td style="display:flex;gap:6px;">
                    <button class="btn btn-primary btn-sm" data-replysub="${esc(s.id)}">Yanıtla</button>
                    <button class="btn btn-outline btn-sm" data-opensub="${esc(s.id)}">Başvuru</button>
                  </td>
                </tr>`).join("") || `<tr><td colspan="7" class="empty-state">E-posta adresi içeren form başvurusu henüz yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="card card-pad" style="max-width:820px;display:grid;gap:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-bottom:14px;border-bottom:1px solid #E2E8F0;">
          <div>
            <strong style="font-size:15px;color:#0B2239;">Bağlı Posta Kutuları &amp; Kurulum</strong>
            <div style="font-size:13px;color:#64748B;margin-top:3px;">Kurumsal IMAP: <strong>mail.kurumsaleposta.com:993 (SSL)</strong> • Gmail: <strong>${esc(LINKED_GMAIL_MAILBOX)}</strong></div>
          </div>
          <span class="pill ${inboundAll.length > 0 ? "pill-won" : "pill-warn"}">${inboundAll.length > 0 ? "Senkronize Veri Var" : "Zamanlayıcı Bekleniyor"}</span>
        </div>
        <div style="display:grid;gap:10px;font-size:13px;color:#334155;">
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div><strong>info@onurozbay.com.tr</strong><div style="font-size:12px;color:#64748B;">Ana Kurumsal Posta Hesabı (IMAP/SMTP yapılandırmaya hazır)</div></div>
            <span class="pill pill-teal">Tanımlı</span>
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div><strong>info@onovaakademi.com.tr</strong><div style="font-size:12px;color:#64748B;">ONOVA Akademi Posta Hesabı (IMAP/SMTP yapılandırmaya hazır)</div></div>
            <span class="pill pill-teal">Tanımlı</span>
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div><strong>${esc(LINKED_GMAIL_MAILBOX)}</strong><div style="font-size:12px;color:#64748B;">Google Apps Script (<code>scripts/gmail-to-dashboard.gs</code>)</div></div>
            <span class="pill pill-warn">Onay Bekliyor</span>
          </div>
        </div>
        <p style="margin:0;font-size:13px;color:#475569;line-height:1.6;">
          Güvenlik nedeniyle e-posta parolaları tarayıcı kodunda veya GitHub'da <strong>asla</strong> tutulmaz.
          Kurumsal kutuların 7/24 otomatik düşmesi için <code>scripts/sync-imap-mailboxes.py</code> betiğini gitignore'lu <code>.env.imap.local</code> dosyasıyla zamanlayıcıda (Görev Zamanlayıcı / cron) her 5 dakikada bir çalıştırın; alternatif olarak Natro panelinden bu iki kutuyu <code>${esc(LINKED_GMAIL_MAILBOX)}</code> adresine yönlendirip Apps Script ile tek merkezden toplayabilirsiniz.
        </p>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:12.5px;color:#0B2239;">Gelen E-posta Kayıt Şeması (<code>email_logs</code>)</strong>
            <button id="copySchemaBtn" class="btn btn-outline btn-sm" type="button">Şemayı Kopyala</button>
          </div>
          <pre style="margin:0;background:#0B2239;color:#E2E8F0;padding:14px;border-radius:10px;font-size:12px;overflow-x:auto;">${esc(webhookSchema)}</pre>
        </div>
      </div>
    `}
  `;

  document.getElementById("emNewBtn")?.addEventListener("click", () => openEmailComposer({}));
  document.getElementById("emCsvBtn")?.addEventListener("click", () => exportEmailsCsv(emailTab === "inbound" ? inbound : outbound));
  el.querySelectorAll("[data-emtab]").forEach((b) => b.addEventListener("click", () => { emailTab = b.dataset.emtab; selectedMailId = null; renderEmails(el); }));
  document.getElementById("emBoxFilter")?.addEventListener("change", (e) => { window.__emBox = e.target.value; selectedMailId = null; renderEmails(el); });
  document.getElementById("emSearch")?.addEventListener("input", (e) => {
    window.__emQ = e.target.value;
    const pos = e.target.selectionStart ?? window.__emQ.length;
    renderEmails(el);
    const next = document.getElementById("emSearch");
    if (next) { next.focus(); next.setSelectionRange(pos, pos); }
  });
  document.getElementById("copySchemaBtn")?.addEventListener("click", () => {
    navigator.clipboard?.writeText(webhookSchema).catch(() => {});
    toast("Kayıt şeması panoya kopyalandı.");
  });

  el.querySelectorAll("[data-mid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      selectedMailId = btn.dataset.mid;
      const item = emailLogs.find((x) => x.id === selectedMailId);
      if (item && item.direction === "inbound" && !item.isRead) {
        await updateDoc(doc(db, "email_logs", item.id), { isRead: true, updatedAt: serverTimestamp() });
      }
      renderEmails(el);
    });
  });

  el.querySelectorAll("[data-replysub]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = submissions.find((x) => x.id === btn.dataset.replysub);
      if (!s) return;
      openEmailComposer({
        to: s.email,
        ref: s.referenceNumber || "",
        subject: `${s.courseTitle || "Doç. Dr. Onur Özbay"} — ${s.referenceNumber || "Bilgi Talebiniz"}`,
        body: REPLY_TEMPLATES[0].text(s),
      });
    });
  });
  el.querySelectorAll("[data-opensub]").forEach((btn) => {
    btn.addEventListener("click", () => setView("inbox", { selectedSubId: btn.dataset.opensub }));
  });

  if (selMail) {
    document.getElementById("emReplyBtn")?.addEventListener("click", () => {
      openEmailComposer({
        to: emailTab === "inbound" ? (selMail.from || "") : (selMail.to || selMail.recipient || ""),
        ref: selMail.referenceNumber || "",
        subject: selMail.subject?.startsWith("Ynt:") ? selMail.subject : `Ynt: ${selMail.subject || "Doç. Dr. Onur Özbay"}`,
        body: "",
      });
    });
    document.getElementById("emToggleReadBtn")?.addEventListener("click", async () => {
      await updateDoc(doc(db, "email_logs", selMail.id), { isRead: !selMail.isRead, updatedAt: serverTimestamp() });
      toast(!selMail.isRead ? "Okundu işaretlendi." : "Okunmadı işaretlendi.");
    });
    document.getElementById("emArchiveBtn")?.addEventListener("click", async () => {
      await updateDoc(doc(db, "email_logs", selMail.id), { isArchived: true, updatedAt: serverTimestamp() });
      selectedMailId = null;
      toast("E-posta arşivlendi.");
    });
    document.getElementById("emDeleteBtn")?.addEventListener("click", async () => {
      if (!confirm("Bu e-posta kaydını silmek istediğinize emin misiniz?")) return;
      await deleteDoc(doc(db, "email_logs", selMail.id));
      selectedMailId = null;
      toast("E-posta kaydı silindi.");
    });
  }
}

function renderCrm(el) {
  const active = submissions.filter((s) => !s.isArchived && s.status !== "spam");
  el.innerHTML = `
    <div class="page-head">
      <div><h1>CRM / Potansiyel Müşteriler</h1><p>${active.length} aktif aday — detay için isme tıklayın.</p></div>
      <div class="head-actions">
        <button class="btn ${crmMode === "kanban" ? "btn-navy" : "btn-outline"} btn-sm" id="modeKanban">Kanban</button>
        <button class="btn ${crmMode === "table" ? "btn-navy" : "btn-outline"} btn-sm" id="modeTable">Tablo</button>
        <button class="btn btn-outline btn-sm" id="crmCsvBtn">CSV İndir</button>
      </div>
    </div>
    ${crmMode === "kanban" ? `
      <div class="kanban">
        ${CRM_STATUSES.filter((s) => s.value !== "spam").map((st) => {
          const list = active.filter((x) => x.status === st.value);
          return `<div class="kanban-col">
            <div class="kanban-head"><span>${st.label}</span><span class="pill pill-muted">${list.length}</span></div>
            ${list.map((l) => `<div class="kanban-card">
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                <strong data-crm-open="${esc(l.id)}">${esc(l.fullName)}</strong>
                <span class="pill ${priorityMeta(l.priority).badge}">${priorityMeta(l.priority).label}</span>
              </div>
              <span style="color:#64748B;">${esc(l.courseTitle || formTypeLabel(l.formType))}</span>
              ${l.phone ? `<span style="color:#475569;font-size:11px;">${esc(l.phone)}</span>` : ""}
              ${l.callbackAt ? `<span class="pill pill-warn" style="width:fit-content;">⏰ ${fmtDate(l.callbackAt).slice(0, 16)}</span>` : ""}
              <select class="select" style="min-height:32px;font-size:11.5px;padding:4px 8px;" data-leadid="${esc(l.id)}">
                ${CRM_STATUSES.map((o) => `<option value="${o.value}" ${o.value === l.status ? "selected" : ""}>${o.label}</option>`).join("")}
              </select>
            </div>`).join("") || `<div style="font-size:12px;color:#64748B;text-align:center;padding:12px;">Boş</div>`}
          </div>`;
        }).join("")}
      </div>
    ` : `
      <div class="card table-wrap">
        <table>
          <thead><tr><th>No</th><th>Ad Soyad</th><th>Telefon</th><th>Form</th><th>Hizmet</th><th>Öncelik</th><th>Durum</th></tr></thead>
          <tbody>
            ${active.map((l) => `<tr>
              <td><code>${esc(l.referenceNumber || "-")}</code></td>
              <td><strong style="cursor:pointer;color:#2563EB;" data-crm-open="${esc(l.id)}">${esc(l.fullName)}</strong></td>
              <td>${esc(l.phone || "-")}</td>
              <td>${esc(formTypeLabel(l.formType))}</td>
              <td>${esc(l.courseTitle || "-")}</td>
              <td><span class="pill ${priorityMeta(l.priority).badge}">${priorityMeta(l.priority).label}</span></td>
              <td><select class="select" style="width:185px;min-height:34px;" data-leadid="${esc(l.id)}">
                ${CRM_STATUSES.map((o) => `<option value="${o.value}" ${o.value === l.status ? "selected" : ""}>${o.label}</option>`).join("")}
              </select></td>
            </tr>`).join("") || `<tr><td colspan="7" class="empty-state">Henüz aday yok.</td></tr>`}
          </tbody>
        </table>
      </div>
    `}
  `;
  document.getElementById("modeKanban")?.addEventListener("click", () => { crmMode = "kanban"; renderCrm(el); });
  document.getElementById("modeTable")?.addEventListener("click", () => { crmMode = "table"; renderCrm(el); });
  document.getElementById("crmCsvBtn")?.addEventListener("click", () => exportSubmissionsCsv(active));
  el.querySelectorAll("[data-crm-open]").forEach((node) => {
    node.addEventListener("click", () => setView("inbox", { selectedSubId: node.dataset.crmOpen }));
  });
  el.querySelectorAll("[data-leadid]").forEach((sel) => {
    sel.addEventListener("change", async (e) => {
      await updateDoc(doc(db, "form_submissions", sel.dataset.leadid), { status: e.target.value, updatedAt: serverTimestamp() });
      toast("CRM aşaması güncellendi.");
    });
  });
}

function renderCallbacks(el) {
  const now = Date.now();
  const list = submissions
    .filter((s) => !s.isArchived && s.status !== "spam" && s.status !== "won" && s.status !== "lost" && (s.callbackAt || s.status === "callback_later"))
    .sort((a, b) => (toMs(a.callbackAt) || Number.MAX_SAFE_INTEGER) - (toMs(b.callbackAt) || Number.MAX_SAFE_INTEGER));

  el.innerHTML = `
    <div class="page-head"><div><h1>Geri Arama Planı</h1><p>Tarih planlanmış veya tekrar aranacak adaylar (${list.length} kayıt).</p></div></div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Ad Soyad</th><th>Telefon</th><th>Hizmet</th><th>Planlanan Zaman</th><th>Durum</th><th>İşlem</th></tr></thead>
        <tbody>
          ${list.map((s) => {
            const overdue = s.callbackAt && toMs(s.callbackAt) < now;
            return `<tr>
              <td><strong>${esc(s.fullName)}</strong></td>
              <td>${esc(s.phone || "-")}</td>
              <td>${esc(s.courseTitle || formTypeLabel(s.formType))}</td>
              <td>${s.callbackAt ? `<span class="pill ${overdue ? "pill-danger" : "pill-warn"}">${overdue ? "Gecikti • " : ""}${fmtDate(s.callbackAt)}</span>` : `<span class="pill pill-muted">Tarih belirlenmedi</span>`}</td>
              <td><span class="pill ${statusMeta(s.status).badge}">${statusMeta(s.status).label}</span></td>
              <td style="display:flex;gap:6px;">
                ${s.phone ? `<a class="btn btn-teal btn-sm" href="tel:${esc(s.phone)}">Ara</a>` : ""}
                <button class="btn btn-outline btn-sm" data-cb-open="${esc(s.id)}">Aç</button>
              </td>
            </tr>`;
          }).join("") || `<tr><td colspan="6" class="empty-state">Bekleyen geri arama yok. Gelen kutusundan herhangi bir başvuruya tarih atayabilirsiniz.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
  el.querySelectorAll("[data-cb-open]").forEach((b) => b.addEventListener("click", () => setView("inbox", { selectedSubId: b.dataset.cbOpen })));
}

function renderArchive(el) {
  const list = submissions.filter((s) => s.isArchived || s.status === "spam");
  el.innerHTML = `
    <div class="page-head"><div><h1>Arşiv &amp; Spam</h1><p>Arşivlenmiş veya spam işaretli kayıtlar (${list.length} kayıt).</p></div></div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>No</th><th>Ad Soyad</th><th>Telefon</th><th>Tür</th><th>Neden</th><th>Tarih</th><th>İşlem</th></tr></thead>
        <tbody>
          ${list.map((s) => `<tr>
            <td><code>${esc(s.referenceNumber || "-")}</code></td>
            <td><strong>${esc(s.fullName)}</strong></td>
            <td>${esc(s.phone || "-")}</td>
            <td>${esc(formTypeLabel(s.formType))}</td>
            <td><span class="pill ${s.status === "spam" ? "pill-danger" : "pill-muted"}">${s.status === "spam" ? "Spam" : "Arşiv"}</span></td>
            <td>${fmtDate(s.createdAt)}</td>
            <td style="display:flex;gap:6px;">
              <button class="btn btn-outline btn-sm" data-restore="${esc(s.id)}">Geri Al</button>
              <button class="btn btn-danger btn-sm" data-harddel="${esc(s.id)}">Sil</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="7" class="empty-state">Arşiv veya spam kaydı bulunmuyor.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
  el.querySelectorAll("[data-restore]").forEach((b) => b.addEventListener("click", async () => {
    await updateDoc(doc(db, "form_submissions", b.dataset.restore), { isArchived: false, status: "new", updatedAt: serverTimestamp() });
    toast("Kayıt gelen kutusuna geri alındı.");
  }));
  el.querySelectorAll("[data-harddel]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Bu kaydı kalıcı olarak silmek istiyor musunuz?")) return;
    await deleteDoc(doc(db, "form_submissions", b.dataset.harddel));
    toast("Kayıt silindi.");
  }));
}

function renderCourses(el) {
  const q = (window.__crsQ || "").toLocaleLowerCase("tr-TR");
  const catFilter = window.__crsCat || "";
  const baseList = [
    ...(catalogData.featuredPrograms || []).map((c) => ({ title: c.title, category: c.category, hours: c.hours, price: c.isFree ? 0 : c.price, status: "published", source: "vitrin" })),
    ...(catalogData.programs || []).map((p) => ({ title: p.t, category: p.cn, hours: 0, price: 0, status: "draft", source: "katalog" })),
  ];
  const merged = [
    ...customCourses.map((c) => ({ id: c.id, title: c.title, category: c.category || "Genel", hours: c.hours || 0, price: c.price || 0, status: c.status || "published", source: "panel" })),
    ...baseList,
  ];
  const filtered = merged.filter((m) => {
    if (catFilter && m.category !== catFilter) return false;
    if (q && !`${m.title} ${m.category}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
    return true;
  });

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Hizmet Yönetimi</h1><p>Toplam ${merged.length.toLocaleString("tr-TR")} hizmet (${customCourses.length} panelden eklenen).</p></div>
    </div>
    <div class="card card-pad" style="margin-bottom:16px;">
      <h3 style="font-size:15px;margin-bottom:12px;">Yeni Hizmet Ekle</h3>
      <form id="newCourseForm" class="form-grid">
        <div class="field"><label>Hizmet Adı *</label><input id="ncTitle" class="input" required placeholder="Örn: Bina Performans Analizi" /></div>
        <div class="field"><label>Kategori</label>
          <select id="ncCat" class="select">
            ${(catalogData.categories || []).map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field"><label>Süre (Saat)</label><input id="ncHours" type="number" class="input" value="20" min="0" /></div>
        <div class="field"><label>Fiyat (TRY, 0 = Teklif)</label><input id="ncPrice" type="number" class="input" value="0" min="0" /></div>
        <div class="field"><label>Yayın Durumu</label>
          <select id="ncStatus" class="select">
            <option value="published">Yayında (Vitrinde Görünür)</option>
            <option value="draft">Hazırlık</option>
          </select>
        </div>
        <div class="field"><label>Kısa Açıklama</label><input id="ncSummary" class="input" placeholder="Hizmetin kapsamı hakkında kısa özet..." /></div>
        <div class="field" style="grid-column:1/-1;"><button type="submit" class="btn btn-primary">Hizmeti Kaydet</button></div>
      </form>
    </div>
    <div class="card">
      <div class="toolbar">
        <input id="crsSearch" class="input" style="max-width:300px;" placeholder="Hizmet veya kategori ara..." value="${esc(window.__crsQ || "")}" />
        <select id="crsCatFilter" class="select" style="max-width:240px;">
          <option value="">Tüm Kategoriler</option>
          ${(catalogData.categories || []).map((c) => `<option value="${esc(c.name)}" ${catFilter === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
        </select>
        <span style="font-size:12px;color:#64748B;font-weight:600;">${filtered.length.toLocaleString("tr-TR")} sonuç</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Hizmet Adı</th><th>Kategori</th><th>Süre</th><th>Ücret</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>
            ${filtered.slice(0, 80).map((c) => `
              <tr>
                <td><strong>${esc(c.title)}</strong></td>
                <td>${esc(c.category)}</td>
                <td>${c.hours ? c.hours + " sa" : "-"}</td>
                <td>${c.price > 0 ? c.price.toLocaleString("tr-TR") + " ₺" : "Teklif"}</td>
                <td><span class="pill ${c.status === "published" ? "pill-won" : "pill-muted"}">${c.status === "published" ? "Yayında" : "Hazırlık"}</span></td>
                <td>${c.id ? `<div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" data-togcrs="${esc(c.id)}" data-curst="${c.status}">${c.status === "published" ? "Gizle" : "Yayınla"}</button><button class="btn btn-danger btn-sm" data-delcrs="${esc(c.id)}">Sil</button></div>` : "-"}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("crsSearch")?.addEventListener("input", (e) => {
    window.__crsQ = e.target.value;
    const pos = e.target.selectionStart ?? window.__crsQ.length;
    renderCourses(el);
    const next = document.getElementById("crsSearch");
    if (next) { next.focus(); next.setSelectionRange(pos, pos); }
  });
  document.getElementById("crsCatFilter")?.addEventListener("change", (e) => { window.__crsCat = e.target.value; renderCourses(el); });
  document.getElementById("newCourseForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("ncTitle").value.trim();
    if (!title) return;
    await addDoc(collection(db, "courses"), {
      tenantId: TENANT_ID,
      title,
      summary: document.getElementById("ncSummary").value.trim(),
      category: document.getElementById("ncCat").value,
      hours: Number(document.getElementById("ncHours").value || 0),
      price: Number(document.getElementById("ncPrice").value || 0),
      status: document.getElementById("ncStatus").value,
      createdAt: serverTimestamp(),
    });
    toast("Yeni hizmet kaydedildi.");
  });
  el.querySelectorAll("[data-togcrs]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const next = btn.dataset.curst === "published" ? "draft" : "published";
      await updateDoc(doc(db, "courses", btn.dataset.togcrs), { status: next });
      toast(next === "published" ? "Hizmet yayına alındı." : "Hizmet hazırlık durumuna alındı.");
    });
  });
  el.querySelectorAll("[data-delcrs]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Bu hizmeti silmek istediğinize emin misiniz?")) return;
      await deleteDoc(doc(db, "courses", btn.dataset.delcrs));
      toast("Hizmet silindi.");
    });
  });
}

function renderCategories(el) {
  const cats = catalogData.categories || [];
  el.innerHTML = `
    <div class="page-head"><div><h1>Kategoriler</h1><p>Toplam ${cats.length} aktif hizmet kategorisi.</p></div></div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Kategori Adı</th><th>Bağlantı</th><th>Toplam Başlık</th></tr></thead>
        <tbody>${cats.map((c) => `<tr><td><strong>${esc(c.name)}</strong></td><td><code>/hizmetler.html</code></td><td>${c.count}</td></tr>`).join("")}</tbody>
      </table>
    </div>
  `;
}

function renderUsers(el) {
  el.innerHTML = `
    <div class="page-head"><div><h1>Kayıtlı Kullanıcılar &amp; Yetkiler</h1><p>Yetkili yöneticiler ve Google ile giriş yapan profiller (${profiles.length} kayıt).</p></div></div>
    <div style="display:grid;gap:12px;margin-bottom:16px;">
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:14.5px;color:#0B2239;">Süper Admin</strong>
            <div style="font-size:13px;color:#475569;margin-top:3px;">cebrailkara@gmail.com — Tüm modüller, yetkiler, kalıcı silme ve sistem ayarları üzerinde tam yetkili.</div>
          </div>
          <span class="pill pill-new">Süper Admin</span>
        </div>
      </div>
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:14.5px;color:#0B2239;">Kurumsal Admin — Onur Özbay</strong>
            <div style="font-size:13px;color:#475569;margin-top:3px;">info@onurozbay.com.tr — E-posta/Şifre ile giriş, CRM, SafirMail E-posta Merkezi ve site yönetimi yetkili.</div>
          </div>
          <span class="pill pill-teal">Admin</span>
        </div>
      </div>
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:14.5px;color:#0B2239;">Kurumsal Admin — ONOVA Akademi</strong>
            <div style="font-size:13px;color:#475569;margin-top:3px;">info@onovaakademi.com.tr — E-posta/Şifre ile giriş, CRM, SafirMail E-posta Merkezi ve site yönetimi yetkili.</div>
          </div>
          <span class="pill pill-teal">Admin</span>
        </div>
      </div>
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:14.5px;color:#0B2239;">Süper Admin</strong>
            <div style="font-size:13px;color:#475569;margin-top:3px;">dronurozbay@gmail.com — Tüm modüller, yetkiler, kalıcı silme ve sistem ayarları üzerinde tam yetkili.</div>
          </div>
          <span class="pill pill-new">Süper Admin</span>
        </div>
      </div>
    </div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Ad Soyad</th><th>E-posta</th><th>Rol</th><th>Son Güncelleme</th></tr></thead>
        <tbody>${profiles.map((p) => {
          const mail = String(p.email || "").toLowerCase();
          const isSuper = SUPER_ADMIN_EMAILS.has(mail) || p.role === "super_admin";
          const isAdm = !isSuper && (ADMIN_EMAILS.has(mail) || p.role === "admin");
          const pillCls = isSuper ? "pill-new" : isAdm ? "pill-teal" : "pill-muted";
          const roleLbl = isSuper ? "Süper Admin" : isAdm ? "Admin" : "Kullanıcı";
          return `<tr>
            <td><strong>${esc(p.fullName || "-")}</strong></td>
            <td>${esc(p.email || "-")}</td>
            <td><span class="pill ${pillCls}">${roleLbl}</span></td>
            <td>${fmtDate(p.updatedAt)}</td>
          </tr>`;
        }).join("") || `<tr><td colspan="4" class="empty-state">Henüz kayıtlı kullanıcı yok.</td></tr>`}</tbody>
      </table>
    </div>
  `;
}

function renderNotifications(el) {
  const perm = typeof Notification !== "undefined" ? Notification.permission : "unsupported";
  el.innerHTML = `
    <div class="page-head"><div><h1>Bildirim &amp; Ses Ayarları</h1><p>Yeni form başvurusu geldiğinde anlık uyarı tercihlerinizi yönetin.</p></div></div>
    <div class="card card-pad" style="max-width:680px;display:grid;gap:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-bottom:14px;border-bottom:1px solid #E2E8F0;">
        <div>
          <strong style="color:#0B2239;">Sesli Bildirim</strong>
          <div style="font-size:12.5px;color:#64748B;">Yeni form mesajı düştüğünde kısa uyarı sesi çalar.</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="testSoundBtn" class="btn btn-outline btn-sm">Sesi Test Et</button>
          <button id="toggleSoundBtn" class="btn ${soundEnabled ? "btn-teal" : "btn-outline"} btn-sm">${soundEnabled ? "Açık" : "Kapalı"}</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <strong style="color:#0B2239;">Masaüstü Bildirimi</strong>
          <div style="font-size:12.5px;color:#64748B;">Tarayıcı sekmesi arka plandayken bildirim gösterir (İzin durumu: <strong>${perm}</strong>).</div>
        </div>
        <button id="toggleDesktopBtn" class="btn ${desktopNotifyEnabled && perm === "granted" ? "btn-teal" : "btn-primary"} btn-sm">
          ${desktopNotifyEnabled && perm === "granted" ? "Açık (Kapat)" : "Etkinleştir"}
        </button>
      </div>
    </div>
  `;
  document.getElementById("testSoundBtn")?.addEventListener("click", () => {
    const prev = soundEnabled;
    soundEnabled = true;
    playAlertChime();
    soundEnabled = prev;
  });
  document.getElementById("toggleSoundBtn")?.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("oz_dash_sound", soundEnabled ? "on" : "off");
    renderNotifications(el);
    toast(soundEnabled ? "Sesli bildirim açıldı." : "Sesli bildirim kapatıldı.");
  });
  document.getElementById("toggleDesktopBtn")?.addEventListener("click", async () => {
    if (typeof Notification === "undefined") return toast("Tarayıcınız masaüstü bildirimlerini desteklemiyor.", true);
    if (desktopNotifyEnabled && Notification.permission === "granted") {
      desktopNotifyEnabled = false;
      localStorage.setItem("oz_dash_notify", "off");
      renderNotifications(el);
      return;
    }
    const res = await Notification.requestPermission();
    desktopNotifyEnabled = res === "granted";
    localStorage.setItem("oz_dash_notify", desktopNotifyEnabled ? "on" : "off");
    renderNotifications(el);
    toast(desktopNotifyEnabled ? "Masaüstü bildirimleri etkinleştirildi." : "Bildirim izni verilmedi.", !desktopNotifyEnabled);
  });
}

function renderSeoGeo(el) {
  const featured = catalogData.featuredPrograms || [];
  const programs = catalogData.programs || [];
  const cats = catalogData.categories || [];
  const totalCatalog = featured.length + programs.length;
  const totalIndexedPages = 14 + featured.length + 6;

  const forbidden = ["e-devlet garantisi", "kesin işe giriş", "iş garantisi", "atama garantisi", "meb onaylı", "üniversite onaylı", "devlet onaylı", "resmi yetki garantisi"];
  const seenTitles = new Map();
  let duplicateTitleCount = 0;
  let forbiddenHitCount = 0;
  let shortSummaryCount = 0;
  let missingMetaCount = 0;

  for (const c of featured) {
    const key = String(c.title || "").trim().toLocaleLowerCase("tr-TR");
    seenTitles.set(key, (seenTitles.get(key) || 0) + 1);
    const hay = `${c.title || ""} ${c.summary || ""}`.toLocaleLowerCase("tr-TR");
    if (forbidden.some((f) => hay.includes(f))) forbiddenHitCount++;
    if (!c.summary || c.summary.trim().length < 50) shortSummaryCount++;
    if (!c.image || !c.summary) missingMetaCount++;
  }
  for (const p of programs) {
    const key = String(p.t || "").trim().toLocaleLowerCase("tr-TR");
    seenTitles.set(key, (seenTitles.get(key) || 0) + 1);
  }
  for (const [, count] of seenTitles.entries()) {
    if (count > 1) duplicateTitleCount++;
  }

  const courseRows = featured.map((c) => {
    const warnings = [];
    if (!c.summary || c.summary.trim().length < 50) warnings.push("Kısa özet (<50 kr)");
    if (!c.image) warnings.push("Görsel eksik");
    if (!c.slug) warnings.push("Sayfa bağlantısı eksik");
    const hay = `${c.title || ""} ${c.summary || ""}`.toLocaleLowerCase("tr-TR");
    if (forbidden.some((f) => hay.includes(f))) warnings.push("Doğrulanmamış iddia kontrolü");
    const score = Math.max(0, 100 - warnings.length * 15);
    return `
      <tr>
        <td style="font-weight:600;"><a href="/hizmetler/${esc(c.slug)}.html" target="_blank" rel="noopener" style="color:#2563EB;">${esc(c.title)}</a></td>
        <td>${esc(c.category)}</td>
        <td>${c.hours ? `${c.hours} saat` : "Saha / teklif"}</td>
        <td>${c.isFree ? "Ücretsiz" : (c.price ? `${Number(c.price).toLocaleString("tr-TR")} TRY` : "Teklif")}</td>
        <td>${(c.summary || "").trim().length} kr</td>
        <td>${warnings.length ? `<span style="color:#92400E;font-weight:600;">${esc(warnings.join(", "))}</span>` : `<span style="color:#166534;font-weight:600;">Uygun</span>`}</td>
        <td><strong>${score}/100</strong></td>
      </tr>`;
  }).join("");

  const sitemaps = [
    ["Ana Sitemap", "/sitemap.xml"],
    ["Anasayfa", "/"],
    ["Biyografi", "/biyografi.html"],
    ["Hizmetler", "/hizmetler.html"],
    ["Yayınlar", "/yayinlar.html"],
    ["Yazılar", "/yazilar.html"],
    ["İletişim", "/iletisim.html"],
  ];

  const geoFiles = [
    ["robots.txt", "/robots.txt"],
    ["llms.txt", "/llms.txt"],
    ["catalog-data.json", "/catalog-data.json"],
    ["sitemap.xml", "/sitemap.xml"],
  ];

  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>SEO &amp; GEO Merkezi</h1>
        <p>Teknik SEO, yapılandırılmış veri, sitemap ve yapay zekâ okunabilir kaynak yönetimi. Bağlanmamış harici servisler açıkça işaretlenir; tahmini trafik veya sıralama rakamı üretilmez.</p>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi"><div class="kpi-label">Yayındaki Statik Sayfa</div><div class="kpi-val">${totalIndexedPages}</div><div class="kpi-sub">Ana sayfalar + ${featured.length} hizmet + 6 yazı</div></div>
      <div class="card kpi"><div class="kpi-label">Hizmet Başlığı</div><div class="kpi-val">${totalCatalog.toLocaleString("tr-TR")}</div><div class="kpi-sub">Hizmet sayfalarında taranabilir HTML</div></div>
      <div class="card kpi"><div class="kpi-label">Sitemap Dosyası</div><div class="kpi-val">1</div><div class="kpi-sub">Tek sitemap.xml</div></div>
      <div class="card kpi"><div class="kpi-label">İç Kalite Uyarıları</div><div class="kpi-val" style="color:${(forbiddenHitCount + duplicateTitleCount + missingMetaCount) > 0 ? "#B45309" : "#166534"}">${forbiddenHitCount + duplicateTitleCount + shortSummaryCount + missingMetaCount}</div><div class="kpi-sub">${duplicateTitleCount} tekrar başlık · ${forbiddenHitCount} iddia uyarısı</div></div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:18px;">
      <div class="card card-pad">
        <h3 style="margin:0 0 8px;">B. Google Search Console &amp; Organik Veri</h3>
        <p style="font-size:13px;color:#475569;margin:0 0 10px;"><strong>Durum: Entegrasyon gerekli</strong> — Gerçek tıklama, gösterim, CTR, ortalama konum, organik satış ve dönüşüm verisi için Google Search Console (<code>https://www.onurozbay.com.tr/</code>) ve GA4 bağlantısı henüz kurulmamıştır.</p>
        <p style="font-size:12.5px;color:#64748B;margin:0;">Yapay zekâ yönlendirme (ChatGPT, Perplexity, Gemini, Copilot), Microsoft Clarity ve PageSpeed Insights API metrikleri de bağlantı sağlanana kadar "Entegrasyon gerekli" olarak raporlanır.</p>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 8px;">E. Teknik SEO &amp; HTTP Durum Kontrolü</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#334155;line-height:1.7;">
          <li><strong>Kanonik Domain:</strong> <code>https://www.onurozbay.com.tr</code></li>
          <li><strong>İletişim E-postası:</strong> <code>info@onurozbay.com.tr</code></li>
          <li><strong>Soft-404 Koruması:</strong> Özel <code>404.html</code> (gerçek HTTP 404 yanıtı)</li>
          <li><strong>Indexlenebilirlik:</strong> Dashboard <code>noindex, nofollow</code> başlığı ile korunur</li>
          <li><strong>Core Web Vitals:</strong> Entegrasyon gerekli (CrUX / PageSpeed Insights API)</li>
        </ul>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:18px;">
      <div class="card card-pad">
        <h3 style="margin:0 0 10px;">XML Sitemap Mimarisi</h3>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${sitemaps.map(([label, url]) => `<a href="${url}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="justify-content:space-between;"><span>${esc(label)}</span><code>${esc(url)}</code></a>`).join("")}
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 10px;">C. GEO &amp; Makine Okunabilir Kaynaklar</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${geoFiles.map(([label, url]) => `<a href="${url}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">${esc(label)} ↗</a>`).join("")}
        </div>
        <p style="font-size:12px;color:#64748B;margin:12px 0 0;">Not: <code>catalog-data.json</code> yardımcı bir kaynaktır; sıralama veya yapay zekâ görünürlük garantisi olarak sunulmaz.</p>
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:18px;">
      <h3 style="margin:0 0 6px;">D &amp; F. Hizmet Bazlı SEO ve İçerik Kalite Denetimi</h3>
      <p style="font-size:12.5px;color:#64748B;margin:0 0 12px;">İç kalite puanı (Google sıralama puanı değildir): 100 üzerinden; eksik/kısa özet (-15), eksik görsel (-15), eksik sayfa bağlantısı (-15), doğrulanmamış iddia (-15). Tekrar başlık sayısı: <strong>${duplicateTitleCount}</strong>.</p>
      <div style="overflow-x:auto;">
        <table class="tbl">
          <thead><tr><th>Hizmet</th><th>Kategori</th><th>Süre</th><th>Ücret</th><th>Özet</th><th>Uyarılar</th><th>İç Puan</th></tr></thead>
          <tbody>${courseRows || `<tr><td colspan="7" style="color:#64748B;">Katalog yükleniyor...</td></tr>`}</tbody>
        </table>
      </div>
    </div>

    <div class="card card-pad">
      <h3 style="margin:0 0 6px;">İçerik Üretim &amp; Doğrulama İlkesi</h3>
      <p style="font-size:13px;color:#475569;margin:0;">Hizmet ve yazı sayfaları sitede taranabilir HTML olarak yer alır. İçerikler kaynak sitedeki doğrulanmış bilgilerle sınırlıdır.</p>
    </div>
  `;
}

function renderSettings(el) {
  el.innerHTML = `
    <div class="page-head"><div><h1>Site Ayarları</h1><p>Canlı sitede kullanılan genel marka, iletişim ve üst duyuru ayarları.</p></div></div>
    <div class="card card-pad" style="max-width:720px;">
      <form id="brandSettingsForm" class="form-grid">
        <div class="field"><label>Slogan</label><input id="stSlogan" class="input" value="${esc(brandSettings.slogan)}" /></div>
        <div class="field"><label>İletişim E-posta</label><input id="stEmail" class="input" value="${esc(brandSettings.email)}" /></div>
        <div class="field"><label>Telefon</label><input id="stPhone" class="input" value="${esc(brandSettings.phone)}" placeholder="0212 XXX XX XX" /></div>
        <div class="field"><label>WhatsApp Numarası</label><input id="stWa" class="input" value="${esc(brandSettings.whatsapp)}" placeholder="905XXXXXXXXX" /></div>
        <div class="field" style="grid-column:1/-1;"><label>Üst Duyuru Metni</label><input id="stAnn" class="input" value="${esc(brandSettings.announcement)}" placeholder="İsteğe bağlı duyuru bandı..." /></div>
        <div class="field" style="grid-column:1/-1;"><button type="submit" class="btn btn-primary">Ayarları Kaydet</button></div>
      </form>
    </div>
  `;
  document.getElementById("brandSettingsForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    brandSettings = {
      tenantId: TENANT_ID,
      slogan: document.getElementById("stSlogan").value.trim(),
      email: document.getElementById("stEmail").value.trim(),
      phone: document.getElementById("stPhone").value.trim(),
      whatsapp: document.getElementById("stWa").value.trim(),
      announcement: document.getElementById("stAnn").value.trim(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "settings", "brand"), brandSettings, { merge: true });
    toast("Site ayarları kaydedildi ve canlı siteye yansıtıldı.");
  });
}

// Email Compose / Log Modal wiring
const emailComposeModal = document.getElementById("emailComposeModal");
document.getElementById("closeEmailModalBtn")?.addEventListener("click", () => emailComposeModal?.classList.remove("open"));
document.getElementById("cancelEmailModalBtn")?.addEventListener("click", () => emailComposeModal?.classList.remove("open"));
emailComposeModal?.addEventListener("click", (e) => { if (e.target === emailComposeModal) emailComposeModal.classList.remove("open"); });
document.getElementById("emTemplate")?.addEventListener("change", (e) => {
  const idx = e.target.value;
  if (idx === "") return;
  const lead = emailComposeLead || {};
  const txt = REPLY_TEMPLATES[Number(idx)].text({
    fullName: "",
    referenceNumber: lead.ref || "",
    courseTitle: "",
  });
  document.getElementById("emBody").value = txt;
});

async function saveOutgoingEmailLog(statusLabel) {
  const to = document.getElementById("emTo").value.trim();
  const ref = document.getElementById("emRef").value.trim();
  const subject = document.getElementById("emSubject").value.trim();
  const body = document.getElementById("emBody").value.trim();
  if (!to || !subject || !body) {
    toast("Lütfen alıcı, konu ve mesaj alanlarını doldurun.", true);
    return null;
  }
  await addDoc(collection(db, "email_logs"), {
    tenantId: TENANT_ID,
    direction: "outbound",
    from: brandSettings.email || currentUser?.email || "dronurozbay@gmail.com",
    to,
    recipient: to,
    subject,
    body,
    referenceNumber: ref,
    status: statusLabel,
    provider: "dashboard_manual",
    isRead: true,
    isArchived: false,
    author: currentUser?.displayName || currentUser?.email || "Süper Admin",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { to, subject, body };
}

document.getElementById("emLogOnlyBtn")?.addEventListener("click", async () => {
  const saved = await saveOutgoingEmailLog("logged_manual");
  if (!saved) return;
  document.getElementById("emailComposeForm")?.reset();
  emailComposeModal?.classList.remove("open");
  emailTab = "outbound";
  toast("E-posta kaydı panele eklendi.");
  setView("emails");
});

document.getElementById("emailComposeForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const saved = await saveOutgoingEmailLog("opened_in_mail_client");
  if (!saved) return;
  const mailtoUrl = `mailto:${encodeURIComponent(saved.to)}?subject=${encodeURIComponent(saved.subject)}&body=${encodeURIComponent(saved.body)}`;
  window.open(mailtoUrl, "_self");
  e.target.reset();
  emailComposeModal?.classList.remove("open");
  emailTab = "outbound";
  toast("Posta uygulaması açıldı ve kayıt panele işlendi.");
  setView("emails");
});

// Manual Lead & Quick Email Modal wiring
document.getElementById("quickNewEmailBtn")?.addEventListener("click", () => {
  if (mailCenter) {
    mailCenter.openCompose({});
  } else {
    setView("emails");
  }
});
const newLeadModal = document.getElementById("newLeadModal");
document.getElementById("quickNewLeadBtn")?.addEventListener("click", () => newLeadModal?.classList.add("open"));
document.getElementById("closeNewLeadBtn")?.addEventListener("click", () => newLeadModal?.classList.remove("open"));
document.getElementById("cancelNewLeadBtn")?.addEventListener("click", () => newLeadModal?.classList.remove("open"));
newLeadModal?.addEventListener("click", (e) => { if (e.target === newLeadModal) newLeadModal.classList.remove("open"); });
document.getElementById("manualLeadForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fullName = document.getElementById("mlName").value.trim();
  const phone = document.getElementById("mlPhone").value.trim();
  if (!fullName || !phone) return;
  const docRef = await addDoc(collection(db, "form_submissions"), {
    tenantId: TENANT_ID,
    referenceNumber: generateRefCode(),
    fullName,
    phone,
    email: document.getElementById("mlEmail").value.trim(),
    city: document.getElementById("mlCity").value.trim(),
    formType: document.getElementById("mlType").value,
    priority: document.getElementById("mlPriority").value,
    courseTitle: document.getElementById("mlCourse").value.trim(),
    message: document.getElementById("mlMessage").value.trim(),
    kvkkConsent: true,
    status: "new",
    isRead: false,
    isArchived: false,
    pageUrl: "dashboard-manual",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  e.target.reset();
  newLeadModal?.classList.remove("open");
  toast("Manuel başvuru CRM'e eklendi.");
  setView("inbox", { selectedSubId: docRef.id });
});

// Navigation & Auth Gate
document.querySelectorAll(".sb-btn").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
document.getElementById("menuToggle")?.addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("sbBackdrop").classList.toggle("open");
});
document.getElementById("sbBackdrop")?.addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sbBackdrop").classList.remove("open");
});

function showGateError(msg) {
  const el = document.getElementById("gateError");
  if (!el) return;
  if (!msg) {
    el.textContent = "";
    el.classList.remove("show");
    return;
  }
  el.textContent = msg;
  el.classList.add("show");
}

function formatAuthError(err) {
  const code = String(err?.code || "");
  const raw = String(err?.message || "");
  if (code === "auth/operation-not-allowed" || raw.includes("PASSWORD_LOGIN_DISABLED")) {
    return "E-posta/Şifre girişi Firebase Authentication konsolunda henüz aktif edilmemiş. Lütfen onova-9bf07 projesinde Authentication → Sign-in method → Email/Password sağlayıcısını etkinleştirin.";
  }
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "E-posta adresi veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.";
  }
  if (code === "auth/too-many-requests") {
    return "Çok fazla başarısız deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.";
  }
  if (code === "auth/configuration-not-found" || raw.includes("CONFIGURATION_NOT_FOUND")) {
    return "Firebase Authentication bu projede henüz yapılandırılmamış.";
  }
  return raw || "Giriş tamamlanamadı. Lütfen tekrar deneyin.";
}

document.getElementById("gatePwToggle")?.addEventListener("click", () => {
  const pwEl = document.getElementById("gatePassword");
  const btn = document.getElementById("gatePwToggle");
  if (!pwEl || !btn) return;
  const show = pwEl.type === "password";
  pwEl.type = show ? "text" : "password";
  btn.textContent = show ? "Gizle" : "Göster";
});

document.getElementById("gateEmailForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  showGateError("");
  const email = String(document.getElementById("gateEmail")?.value || "").trim().toLowerCase();
  const password = String(document.getElementById("gatePassword")?.value || "");
  const btn = document.getElementById("gateEmailBtn");
  if (!email || !password) return;
  if (btn) { btn.disabled = true; btn.textContent = "Giriş yapılıyor..."; }
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    showGateError(formatAuthError(err));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "E-posta ile Giriş Yap"; }
  }
});

document.getElementById("gateSignInBtn")?.addEventListener("click", async () => {
  showGateError("");
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err?.code === "auth/popup-blocked") {
      await signInWithRedirect(auth, provider);
      return;
    }
    showGateError(formatAuthError(err));
  }
});
document.getElementById("gateSignOutBtn")?.addEventListener("click", () => signOut(auth));
document.getElementById("logoutBtn")?.addEventListener("click", () => {
  mailCenter?.dispose();
  signOut(auth);
});

getRedirectResult(auth).catch(() => {});

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  const gate = document.getElementById("gate");
  const appEl = document.getElementById("app");
  const emailForm = document.getElementById("gateEmailForm");
  const divider = document.getElementById("gateDivider");
  const signInBtn = document.getElementById("gateSignInBtn");
  const signOutBtn = document.getElementById("gateSignOutBtn");
  const roleBadge = document.getElementById("tbRoleBadge");

  if (!user) {
    unsubs.forEach((fn) => fn());
    unsubs = [];
    gate.style.display = "grid";
    appEl.classList.remove("ready");
    if (roleBadge) roleBadge.style.display = "none";
    document.getElementById("gateTitle").textContent = "Yönetim Paneli";
    document.getElementById("gateDesc").textContent = "Doç. Dr. Onur Özbay & ONOVA yönetim paneline e-posta/şifre veya yetkili Google hesabınızla giriş yapın.";
    showGateError("");
    if (emailForm) emailForm.style.display = "grid";
    if (divider) divider.style.display = "flex";
    signInBtn.style.display = "inline-flex";
    signOutBtn.style.display = "none";
    return;
  }

  const email = (user.email || "").toLowerCase();
  let claimRole = "";
  let altClaimRole = "";
  try {
    const tokenRes = await user.getIdTokenResult(true);
    claimRole = String(tokenRes?.claims?.onurozbayRole || "");
    altClaimRole = String(tokenRes?.claims?.onovaAkademiRole || "");
  } catch {
    claimRole = "";
    altClaimRole = "";
  }

  const isSuper = claimRole === "super_admin" || altClaimRole === "super_admin" || (SUPER_ADMIN_EMAILS.has(email) && user.emailVerified !== false);
  const isAdm = isSuper || claimRole === "admin" || altClaimRole === "admin" || (ADMIN_EMAILS.has(email) && user.emailVerified !== false);
  currentIsSuperAdmin = isSuper;

  if (!isAdm) {
    unsubs.forEach((fn) => fn());
    unsubs = [];
    gate.style.display = "grid";
    appEl.classList.remove("ready");
    if (roleBadge) roleBadge.style.display = "none";
    document.getElementById("gateTitle").textContent = "Yetkisiz Erişim";
    document.getElementById("gateDesc").textContent = `${email} hesabı yönetici listesinde yer almıyor. Lütfen yetkili hesapla giriş yapın.`;
    if (emailForm) emailForm.style.display = "none";
    if (divider) divider.style.display = "none";
    signInBtn.style.display = "none";
    signOutBtn.style.display = "inline-flex";
    return;
  }

  showGateError("");
  gate.style.display = "none";
  appEl.classList.add("ready");
  if (roleBadge) {
    roleBadge.textContent = isSuper ? "Süper Admin" : "Admin";
    roleBadge.className = "pill " + (isSuper ? "pill-new" : "pill-teal");
    roleBadge.style.display = "inline-flex";
  }
  document.getElementById("tbName").textContent = user.displayName || email;
  document.getElementById("sbEmail").textContent = `${email} • ${isSuper ? "Süper Admin" : "Admin"}`;
  const av = document.getElementById("tbAvatar");
  if (user.photoURL) { av.src = user.photoURL; av.style.display = "block"; }
  setDoc(doc(db, "profiles", user.uid), {
    tenantId: TENANT_ID,
    uid: user.uid,
    fullName: user.displayName || "",
    email,
    photoUrl: user.photoURL || "",
    role: isSuper ? "super_admin" : "admin",
    updatedAt: serverTimestamp(),
  }, { merge: true }).catch(() => {});
  startListeners();
  render();
});
