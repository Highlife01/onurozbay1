import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, query, where, orderBy, limit,
  onSnapshot, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const SUPER_ADMIN_EMAILS = new Set(["cebrailkara@gmail.com", "dronurozbay@gmail.com"]);
const ADMIN_EMAILS = new Set(["info@onurozbay.com.tr", "info@onovaakademi.com.tr"]);
const TENANT_ID = "onurozbay";
const MAIL_CENTER_URL = "./mail-center.js?v=16";
const DASH_CACHE_KEY = "oz_dash_cms_v1";
const DASH_CACHE_TTL_MS = 5 * 60 * 1000;
const BUNDLE_SEEDED_KEY = "oz_cms_bundle_seeded";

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
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch {
  db = getFirestore(app);
}
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

let currentUser = null;
let currentIsSuperAdmin = false;
let activeView = "overview";
let overviewRange = "all";
let crmMode = "kanban";
let selectedSubId = null;
let selectedSubIds = new Set();
let inboxFilterMode = "active"; // active | unread
let submissions = [];
let hasInitialSubsSnapshot = false;
let emailLogs = [];
let hasInitialEmailSnapshot = false;
let mailCenter = null;
let mailCenterPromise = null;
let cachedMailAccounts = [];
let lastCmsCacheTs = 0;
let pendingRenderRaf = 0;
let emailComposeLead = null;
let profiles = [];
let customCourses = [];
let cmsPosts = [];
let cmsBooks = [];
let cmsFaqs = [];
let auditLogs = [];
let editingPostId = "";
let editingBookId = "";
let editingFaqId = "";
let editingCourseId = "";
let auditLoaded = false;
const PUBLIC_BUNDLE_CACHE_KEY = "oz_cms_bundle_v1";

async function syncPublicCmsBundle() {
  try {
    const bundle = {
      tenantId: TENANT_ID,
      brand: { ...brandSettings },
      site: { ...siteContent },
      posts: cmsPosts
        .filter((p) => p.status === "published")
        .map(({ createdAt, updatedAt, ...rest }) => rest)
        .sort((a, b) => String(b.publishedAt || b.updatedAtIso || "").localeCompare(String(a.publishedAt || a.updatedAtIso || ""))),
      books: cmsBooks
        .filter((b) => b.status === "published")
        .map(({ createdAt, updatedAt, ...rest }) => rest),
      faqs: cmsFaqs
        .filter((f) => f.status === "published")
        .map(({ createdAt, updatedAt, ...rest }) => rest)
        .sort((a, b) => Number(a.order || 99) - Number(b.order || 99)),
      courses: customCourses
        .filter((c) => c.status === "published")
        .map(({ createdAt, updatedAt, ...rest }) => rest),
      updatedAtIso: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "settings", "onurozbay_public_bundle"), bundle);
    try {
      localStorage.removeItem(PUBLIC_BUNDLE_CACHE_KEY);
      localStorage.setItem(BUNDLE_SEEDED_KEY, "1");
    } catch {}
    saveDashCache();
  } catch {
    // Non-blocking: individual docs stay saved
  }
}

function clearDashCache() {
  lastCmsCacheTs = 0;
  try { sessionStorage.removeItem(DASH_CACHE_KEY); } catch {}
}

function saveDashCache() {
  try {
    lastCmsCacheTs = Date.now();
    sessionStorage.setItem(DASH_CACHE_KEY, JSON.stringify({
      ts: lastCmsCacheTs,
      profiles,
      customCourses,
      cmsPosts,
      cmsBooks,
      cmsFaqs,
      brandSettings,
      siteContent,
      cachedMailAccounts,
    }));
  } catch {
    // Ignore storage quota errors
  }
}

function loadDashCache() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(DASH_CACHE_KEY) || "null");
    if (!raw || !raw.ts || Date.now() - raw.ts > DASH_CACHE_TTL_MS) return false;
    lastCmsCacheTs = raw.ts;
    if (Array.isArray(raw.profiles)) profiles = raw.profiles;
    if (Array.isArray(raw.customCourses)) customCourses = raw.customCourses;
    if (Array.isArray(raw.cmsPosts)) cmsPosts = raw.cmsPosts;
    if (Array.isArray(raw.cmsBooks)) cmsBooks = raw.cmsBooks;
    if (Array.isArray(raw.cmsFaqs)) cmsFaqs = raw.cmsFaqs;
    if (raw.brandSettings) brandSettings = { ...brandSettings, ...raw.brandSettings };
    if (raw.siteContent) siteContent = { ...siteContent, ...raw.siteContent };
    if (Array.isArray(raw.cachedMailAccounts)) cachedMailAccounts = raw.cachedMailAccounts;
    return true;
  } catch {
    return false;
  }
}

function scheduleRender() {
  if (pendingRenderRaf) return;
  pendingRenderRaf = requestAnimationFrame(() => {
    pendingRenderRaf = 0;
    render();
  });
}

function debounce(fn, ms = 90) {
  let t = 0;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

function getMailUnreadCount() {
  if (mailCenter) return Number(mailCenter.getUnreadCount() || 0);
  return cachedMailAccounts.reduce((sum, a) => sum + Number(a.summary?.inboxUnseen || 0), 0);
}

function getMailAccountSummariesLite() {
  if (mailCenter) return mailCenter.getAccountSummaries();
  return cachedMailAccounts.map((a) => ({
    id: a.id,
    email: a.email,
    hasCredentials: Boolean(a.hasCredentials),
    unseen: Number(a.summary?.inboxUnseen || 0),
    ok: Boolean(a.summary?.ok),
  }));
}

async function ensureMailCenter() {
  if (mailCenter) return mailCenter;
  if (mailCenterPromise) return mailCenterPromise;
  mailCenterPromise = import(MAIL_CENTER_URL)
    .then(({ createMailCenter }) => {
      mailCenter = createMailCenter({
        app,
        db,
        toast,
        initialAccounts: cachedMailAccounts,
        getSubmissions: () => submissions,
        getCurrentUser: () => currentUser,
        getIsAdmin: () => currentIsSuperAdmin || ADMIN_EMAILS.has((currentUser?.email || "").toLowerCase()),
        getIsSuperAdmin: () => currentIsSuperAdmin,
        openSubmission: (id) => setView("inbox", { selectedSubId: id }),
        onUnreadChange: () => {
          updateBadges();
          if (activeView === "overview") scheduleRender();
        },
        onNewMail: ({ count }) => {
          playAlertChime();
          sendDesktopAlert({ fullName: "Kurumsal E-posta", courseTitle: `${count} yeni ileti alındı` });
        },
      });
      return mailCenter;
    })
    .catch((err) => {
      mailCenterPromise = null;
      toast("E-posta Merkezi modülü yüklenemedi: " + (err?.message || "Ağ hatası"), true);
      throw err;
    });
  return mailCenterPromise;
}

async function reloadCmsCollection(colName) {
  try {
    const snap = await getDocs(query(collection(db, colName), where("tenantId", "==", TENANT_ID)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (colName === "courses") customCourses = rows.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    else if (colName === "posts") cmsPosts = rows.sort((a, b) => toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt));
    else if (colName === "books") cmsBooks = rows.sort((a, b) => toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt));
    else if (colName === "faqs") cmsFaqs = rows.sort((a, b) => Number(a.order || 99) - Number(b.order || 99));
    await syncPublicCmsBundle();
    scheduleRender();
  } catch {
    // Keep existing local state
  }
}

async function loadAuditLogsLazy() {
  if (auditLoaded) return;
  auditLoaded = true;
  try {
    const qAudit = query(
      collection(db, "audit_logs"),
      where("tenantId", "==", TENANT_ID),
      orderBy("createdAt", "desc"),
      limit(60)
    );
    const snap = await getDocs(qAudit);
    auditLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    try {
      const snap = await getDocs(query(collection(db, "audit_logs"), where("tenantId", "==", TENANT_ID), limit(60)));
      auditLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    } catch {
      auditLoaded = false;
    }
  }
  if (activeView === "audit") render();
}
let catalogData = { categories: [], featuredPrograms: [], programs: [] };
let brandSettings = { slogan: "Her An Hazır, Her Durumda Güvende!", email: "info@onurozbay.com.tr", phone: "0532 514 70 63", whatsapp: "905325147063", announcement: "" };
const DEFAULT_CREDENTIALS = [
  { label: "Akademi", text: "BCU Sağlık ve Sosyal Bilimler Bölüm Başkanı" },
  { label: "Sivil toplum", text: "ADAFED Yönetim Kurulu Başkanı" },
  { label: "Kurum", text: "ONOVA Afet ve Risk Akademisi kurucusu" },
  { label: "Eğitim", text: "Birleşmiş Milletler afet yönetimi eğitimleri" },
  { label: "Yayın", text: "Afet Yönetim Rehberi yazarı" },
];
const DEFAULT_SITE_CONTENT = {
  heroEyebrow: "ONOVA Afet ve Risk Akademisi",
  heroTitle: "Her an hazır, her durumda güvende.",
  heroLead: "Afet ve acil durum yönetimi, kriz liderliği ve risk analizi alanlarında akademik bilgiyi saha uygulamasıyla birleştiren çalışmalar.",
  heroPrimaryLabel: "Çalışmaları inceleyin",
  heroPrimaryUrl: "/hizmetler",
  heroSecondaryLabel: "İletişime geçin",
  heroSecondaryUrl: "/iletisim",
  bioHeading: "Riskleri afet olmadan önce görmek.",
  bioSummary: "Doç. Dr. Onur Özbay; afet ve acil durum yönetimi, kriz liderliği ve risk analizi alanlarında akademik ve uygulamaya dayalı çalışmalar yürüten bir uzmandır. Brussels Capital University (BCU) Sağlık ve Sosyal Bilimler Bölüm Başkanı olarak görev yapmakta, aynı zamanda ADAFED Yönetim Kurulu Başkanlığını sürdürmektedir.",
  bioParagraph2: "Kamu kurumları, yerel yönetimler ve özel sektör için afet yönetim sistemlerinin kurulması, risk analizleri ve eğitim programlarının geliştirilmesi alanlarında çalışır.",
  ctaBandTitle: "Hazırlık, kriz anına bırakılmaz.",
  ctaBandText: "Adana merkez ve İstanbul şube üzerinden görüşme planlayabilirsiniz.",
  ctaBandBtnLabel: "Görüşme talep edin",
  ctaBandBtnUrl: "/iletisim",
  footerSummary: "Afet yönetimi, risk analizi, bina performans analizi ve kurumsal dayanıklılık danışmanlığı.",
  addressAdana: "Turgut Özal Blv. 102/3, Çukurova",
  addressIstanbul: "Global Plaza No:69, Ümraniye",
  announcementEnabled: false,
  announcementLink: "/iletisim",
  showCredBar: true,
  showHomeForm: true,
  showCtaBand: true,
  credentials: DEFAULT_CREDENTIALS.map((c) => ({ ...c })),
};
let siteContent = { ...DEFAULT_SITE_CONTENT, credentials: DEFAULT_CREDENTIALS.map((c) => ({ ...c })) };
const safeHref = (u) => {
  const s = String(u || "").trim();
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (/^https:\/\//i.test(s)) return s;
  return "";
};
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
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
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
  const imapUnread = getMailUnreadCount();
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

async function loadStaticDashboardData({ force = false } = {}) {
  if (!force && loadDashCache()) {
    updateBadges();
    if (["overview", "users", "courses", "posts", "books", "faqs", "seo", "settings"].includes(activeView)) scheduleRender();
    return;
  }
  const bundleSeeded = (() => { try { return localStorage.getItem(BUNDLE_SEEDED_KEY) === "1"; } catch { return false; } })();
  const tasks = [
    getDocs(query(collection(db, "profiles"), where("tenantId", "==", TENANT_ID), limit(100))),
    getDocs(query(collection(db, "courses"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "posts"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "books"), where("tenantId", "==", TENANT_ID))),
    getDocs(query(collection(db, "faqs"), where("tenantId", "==", TENANT_ID))),
    getDoc(doc(db, "settings", "brand")),
    getDoc(doc(db, "settings", "onurozbay_site")),
    getDocs(collection(db, "mailAccountSettings")),
    !bundleSeeded ? getDoc(doc(db, "settings", "onurozbay_public_bundle")) : Promise.resolve(null),
  ];
  const res = await Promise.allSettled(tasks);
  const [rProf, rCrs, rPost, rBook, rFaq, rBrand, rSite, rMailMeta, rBundle] = res;
  if (rProf.status === "fulfilled") profiles = rProf.value.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt));
  if (rCrs.status === "fulfilled") customCourses = rCrs.value.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  if (rPost.status === "fulfilled") cmsPosts = rPost.value.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt));
  if (rBook.status === "fulfilled") cmsBooks = rBook.value.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt));
  if (rFaq.status === "fulfilled") cmsFaqs = rFaq.value.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => Number(a.order || 99) - Number(b.order || 99));
  if (rBrand.status === "fulfilled" && rBrand.value.exists()) brandSettings = { ...brandSettings, ...rBrand.value.data() };
  if (rSite.status === "fulfilled" && rSite.value.exists()) siteContent = { ...siteContent, ...rSite.value.data() };
  if (rMailMeta.status === "fulfilled") cachedMailAccounts = rMailMeta.value.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (!bundleSeeded && rBundle.status === "fulfilled" && rBundle.value) {
    if (!rBundle.value.exists()) syncPublicCmsBundle();
    else { try { localStorage.setItem(BUNDLE_SEEDED_KEY, "1"); } catch {} }
  }
  saveDashCache();
  updateBadges();
  if (["overview", "users", "courses", "posts", "books", "faqs", "seo", "settings"].includes(activeView)) scheduleRender();
}

function startListeners() {
  unsubs.forEach((fn) => fn());
  unsubs = [];
  hasInitialSubsSnapshot = false;
  hasInitialEmailSnapshot = false;

  const attachSubsListener = (withOrder = true) => {
    const qSubs = withOrder
      ? query(collection(db, "form_submissions"), where("tenantId", "==", TENANT_ID), orderBy("createdAt", "desc"), limit(250))
      : query(collection(db, "form_submissions"), where("tenantId", "==", TENANT_ID), limit(250));
    const u = onSnapshot(qSubs, (snap) => {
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
      else if (["overview", "inbox", "crm", "callbacks", "archive"].includes(activeView)) scheduleRender();
    }, (err) => {
      if (withOrder && err?.code === "failed-precondition") {
        attachSubsListener(false);
        return;
      }
      toast("Başvurular yüklenirken erişim hatası oluştu.", true);
    });
    unsubs.push(u);
  };
  attachSubsListener(true);

  const attachEmailListener = (withOrder = true) => {
    const qEmails = withOrder
      ? query(collection(db, "email_logs"), where("tenantId", "==", TENANT_ID), orderBy("createdAt", "desc"), limit(100))
      : query(collection(db, "email_logs"), where("tenantId", "==", TENANT_ID), limit(100));
    const u = onSnapshot(qEmails, (snap) => {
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
      if (activeView === "overview") scheduleRender();
    }, (err) => {
      if (withOrder && err?.code === "failed-precondition") {
        attachEmailListener(false);
      }
    });
    unsubs.push(u);
  };
  attachEmailListener(true);

  loadStaticDashboardData();

  if (!catalogData.categories?.length) {
    fetch("/catalog-data.json?v=1").then((r) => r.json()).then((d) => {
      catalogData = d;
      if (["overview", "courses", "categories", "seo"].includes(activeView)) scheduleRender();
    }).catch(() => {});
  }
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
    posts: "Yazılar / Blog Yönetimi (CMS)",
    books: "Kitap & Yayın Yönetimi",
    faqs: "SSS Yönetimi (Canlı Site)",
    courses: "Hizmet Yönetimi",
    categories: "Kategoriler",
    users: "Kayıtlı Kullanıcılar & Yetkiler",
    audit: "Sistem Kayıtları (Audit Logs)",
    seo: "SEO & GEO Merkezi",
    notifications: "Bildirim & Ses Ayarları",
    settings: "Site İçerik & Marka Ayarları",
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
  if (activeView === "emails") {
    if (mailCenter) return mailCenter.mount(el);
    el.innerHTML = `<div class="card card-pad"><div class="empty-state"><strong>Onur Özbay E-posta Merkezi yükleniyor...</strong><br><span style="font-size:12px;">İlk açılışta talep üzerine indirilir (ana paneli hızlandırmak için ayrıldı).</span></div></div>`;
    ensureMailCenter().then((mc) => { if (activeView === "emails") mc.mount(el); }).catch(() => {});
    return;
  }
  if (activeView === "crm") return renderCrm(el);
  if (activeView === "callbacks") return renderCallbacks(el);
  if (activeView === "archive") return renderArchive(el);
  if (activeView === "posts") return renderPosts(el);
  if (activeView === "books") return renderBooks(el);
  if (activeView === "faqs") return renderFaqs(el);
  if (activeView === "courses") return renderCourses(el);
  if (activeView === "categories") return renderCategories(el);
  if (activeView === "users") return renderUsers(el);
  if (activeView === "audit") { loadAuditLogsLazy(); return renderAuditLogs(el); }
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
        <button class="btn btn-navy btn-sm" id="ovBackupBtn" title="CMS ve CRM verilerini JSON olarak indir (parolasız)">Yedek (JSON)</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi clickable" id="kpiTotal"><div class="kpi-top"><div class="kpi-label">Toplam Başvuru</div><span class="kpi-icon">IN</span></div><div class="kpi-val">${scoped.length}</div><div class="kpi-sub">${fresh} yeni başvuru</div></div>
      <div class="card kpi clickable" id="kpiUnread"><div class="kpi-top"><div class="kpi-label">Okunmamış Mesaj</div><span class="kpi-icon">●</span></div><div class="kpi-val" style="color:${unread > 0 ? "#1D4ED8" : "#071726"}">${unread}</div><div class="kpi-sub">Anlık bildirim ${soundEnabled ? "sesli" : "sessiz"}</div></div>
      <div class="card kpi kpi-navy"><div class="kpi-top"><div class="kpi-label">Bugün Gelen</div><span class="kpi-icon">24h</span></div><div class="kpi-val">${todayCount}</div><div class="kpi-sub">Canlı form akışı</div></div>
      <div class="card kpi kpi-amber clickable" id="kpiCallbacks"><div class="kpi-top"><div class="kpi-label">Bekleyen Geri Arama</div><span class="kpi-icon">⏰</span></div><div class="kpi-val" style="color:${dueCallbacks.length > 0 ? "#B45309" : "#071726"}">${dueCallbacks.length}</div><div class="kpi-sub">Planlanan aramalar</div></div>
      <div class="card kpi kpi-green clickable" id="kpiWon"><div class="kpi-top"><div class="kpi-label">Satışa Dönüşen</div><span class="kpi-icon">✓</span></div><div class="kpi-val" style="color:#15803D">${won}</div><div class="kpi-sub">Dönüşüm oranı: %${conv}</div></div>
      <div class="card kpi kpi-navy clickable" id="kpiUsers"><div class="kpi-top"><div class="kpi-label">Kayıtlı Kullanıcı</div><span class="kpi-icon">ID</span></div><div class="kpi-val">${profiles.length}</div><div class="kpi-sub">Yetkili &amp; Google profiller</div></div>
      <div class="card kpi kpi-teal clickable" id="kpiCourses"><div class="kpi-top"><div class="kpi-label">Hizmet Başlığı</div><span class="kpi-icon">H</span></div><div class="kpi-val">${totalCatalog.toLocaleString("tr-TR")}</div><div class="kpi-sub">${customCourses.length} panelden eklenen</div></div>
      <div class="card kpi kpi-teal clickable" id="kpiEmails"><div class="kpi-top"><div class="kpi-label">Kurumsal E-posta</div><span class="kpi-icon">@</span></div><div class="kpi-val" style="color:${getMailUnreadCount() > 0 ? "#1D4ED8" : "#071726"}">${getMailUnreadCount() || emailLogs.filter((m) => m.direction === "inbound" && !m.isRead && !m.isArchived).length}</div><div class="kpi-sub">${(() => { const accs = getMailAccountSummariesLite(); const ready = accs.filter((a) => a.hasCredentials && a.ok).length; return accs.length ? `${ready}/${accs.length} hesap bağlı • saatlik tarama` : `${emailLogs.filter((m) => !m.isArchived).length} kayıtlı ileti`; })()}</div></div>
    </div>

    <div class="sys-strip">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <span class="pill pill-won">Tek Paket Cache: Aktif (10 dk)</span>
        <span class="pill pill-teal">Panel Cache: ${lastCmsCacheTs ? `${Math.max(0, Math.round((Date.now() - lastCmsCacheTs) / 60000))} dk önce` : "canlı"} (5 dk TTL)</span>
        <span class="pill pill-new">Canlı Dinleyici: 2 (Limitli)</span>
        <span class="pill pill-muted">E-posta Merkezi: Talep Üzerine (${mailCenter ? "Hazır" : "Hafif Mod"})</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" id="ovRefreshAllBtn">↻ Verileri Yenile</button>
        <button type="button" class="btn btn-outline btn-sm" id="ovSyncBundleBtn">↻ Paket Önbelleği Yenile</button>
        <button type="button" class="btn btn-outline btn-sm" id="ovGoSeoBtn">SEO &amp; GEO Denetimi</button>
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:18px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <strong style="font-size:14px;color:#071726;display:block;">Hızlı Site &amp; İçerik Yönetimi</strong>
        <span style="font-size:12.5px;color:#334155;">Yayında: <strong>${cmsPosts.filter((p) => p.status === "published").length}</strong> CMS yazı · <strong>${cmsBooks.filter((b) => b.status === "published").length}</strong> kitap · <strong>${cmsFaqs.filter((f) => f.status === "published").length}</strong> SSS · <strong>${customCourses.filter((c) => c.status === "published").length}</strong> hizmet</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" class="btn btn-primary btn-sm" id="ovActPost">+ Yeni Yazı</button>
        <button type="button" class="btn btn-outline btn-sm" id="ovActFaq">+ Yeni SSS</button>
        <button type="button" class="btn btn-outline btn-sm" id="ovActBook">+ Kitap / PDF</button>
        <button type="button" class="btn btn-outline btn-sm" id="ovActService">+ Hizmet</button>
        <button type="button" class="btn btn-navy btn-sm" id="ovActSettings">Site Ayarları</button>
        <button type="button" class="btn btn-teal btn-sm" id="ovActMail">E-posta Merkezi</button>
        <a href="/" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Canlı Site ↗</a>
      </div>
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
        <div class="card-head"><h3>CRM Aşama Dağılımı</h3><span class="pill pill-muted">${scoped.length}</span></div>
        <div class="chart-body">${(() => {
          const palette = ["#1D4ED8", "#0F766E", "#15803D", "#B45309", "#4F46E5", "#B91C1C"];
          const total = byStatus.reduce((sum, x) => sum + x[1], 0);
          if (!total) return `<div class="empty-state" style="padding:18px;">Henüz veri yok.</div>`;
          let acc = 0;
          const stops = byStatus.slice(0, 6).map(([, val], idx) => {
            const start = Math.round((acc / total) * 360);
            acc += val;
            const end = Math.round((acc / total) * 360);
            return `${palette[idx % palette.length]} ${start}deg ${end}deg`;
          });
          return `<div class="donut-wrap">
            <div class="donut" style="background:conic-gradient(${stops.join(", ")});"><div class="donut-hole">${total}</div></div>
            <div class="donut-legend">${byStatus.slice(0, 6).map(([lbl, val], idx) => `<div class="donut-leg-row"><span><span class="donut-dot" style="background:${palette[idx % palette.length]};"></span>${esc(lbl)}</span><strong>${val}</strong></div>`).join("")}</div>
          </div>`;
        })()}</div>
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
          <thead><tr><th>No</th><th>Ad Soyad</th><th>Telefon</th><th>Form</th><th>Hizmet / Konu</th><th>Durum</th><th>Tarih</th><th>İşlem</th></tr></thead>
          <tbody>
            ${allActive.slice(0, 10).map((s) => `
              <tr class="row-click" data-open-sub="${esc(s.id)}">
                <td><code>${esc(s.referenceNumber || "-")}</code></td>
                <td><strong style="color:${!s.isRead ? "#1D4ED8" : "#071726"}">${!s.isRead ? "● " : ""}${esc(s.fullName)}</strong></td>
                <td>${esc(s.phone || "-")}</td>
                <td><span class="pill pill-muted">${esc(formTypeLabel(s.formType))}</span></td>
                <td>${esc(s.courseTitle || "Genel")}</td>
                <td><span class="pill ${statusMeta(s.status).badge}">${statusMeta(s.status).label}</span></td>
                <td>${fmtDate(s.createdAt)}</td>
                <td><button type="button" class="btn btn-danger btn-sm" data-ov-del="${esc(s.id)}">Sil</button></td>
              </tr>`).join("") || `<tr><td colspan="8" class="empty-state">Henüz form başvurusu yok. Sitedeki formlar doldurulduğunda anında buraya düşer.</td></tr>`}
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
  document.getElementById("ovBackupBtn")?.addEventListener("click", () => {
    const dump = {
      exportedAt: new Date().toISOString(),
      tenantId: TENANT_ID,
      note: "Parola veya kasa anahtarı içermez.",
      settings: { brand: brandSettings, site: siteContent },
      form_submissions: submissions,
      posts: cmsPosts,
      books: cmsBooks,
      faqs: cmsFaqs,
      courses: customCourses,
    };
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `onurozbay-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Tam CMS & CRM JSON yedeği indirildi.");
  });
  document.getElementById("ovRefreshAllBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("ovRefreshAllBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Yenileniyor..."; }
    try {
      clearDashCache();
      await loadStaticDashboardData({ force: true });
      toast("CMS ve panel verileri sunucudan yenilendi.");
    } catch (err) {
      toast(err?.message || "Veriler yenilenemedi.", true);
    } finally {
      const b2 = document.getElementById("ovRefreshAllBtn");
      if (b2) { b2.disabled = false; b2.textContent = "↻ Verileri Yenile"; }
    }
  });
  document.getElementById("ovSyncBundleBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("ovSyncBundleBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Yenileniyor..."; }
    try {
      await syncPublicCmsBundle();
      toast("Tek paket canlı önbellek belgesi güncellendi.");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "↻ Paket Önbelleği Yenile"; }
    }
  });
  document.getElementById("ovGoSeoBtn")?.addEventListener("click", () => setView("seo"));
  document.getElementById("ovActPost")?.addEventListener("click", () => { editingPostId = ""; setView("posts"); });
  document.getElementById("ovActFaq")?.addEventListener("click", () => { editingFaqId = ""; setView("faqs"); });
  document.getElementById("ovActBook")?.addEventListener("click", () => { editingBookId = ""; setView("books"); });
  document.getElementById("ovActService")?.addEventListener("click", () => { editingCourseId = ""; setView("courses"); });
  document.getElementById("ovActSettings")?.addEventListener("click", () => setView("settings"));
  document.getElementById("ovActMail")?.addEventListener("click", () => setView("emails"));
  el.querySelectorAll("[data-ov-del]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.ovDel;
      const item = submissions.find((x) => x.id === id);
      if (!confirm(`${item?.fullName || "Bu"} form mesajını kalıcı olarak silmek istiyor musunuz?`)) return;
      try {
        await deleteDoc(doc(db, "form_submissions", id));
        selectedSubIds.delete(id);
        if (selectedSubId === id) selectedSubId = null;
        toast("Form mesajı silindi.");
      } catch (err) { toast(err?.message || "Silme başarısız.", true); }
    });
  });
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
  const getFilteredSubs = () => {
    const qLow = (window.__inboxQ || "").toLocaleLowerCase("tr-TR");
    const stV = window.__inboxSt || "";
    const ftV = window.__inboxFt || "";
    const prV = window.__inboxPr || "";
    return submissions.filter((s) => {
      if (s.isArchived || s.status === "spam") return false;
      if (inboxFilterMode === "unread" && s.isRead) return false;
      if (stV && s.status !== stV) return false;
      if (ftV && s.formType !== ftV) return false;
      if (prV && (s.priority || "normal") !== prV) return false;
      if (qLow && !`${s.fullName} ${s.phone} ${s.email} ${s.city} ${s.referenceNumber} ${s.courseTitle} ${s.message}`.toLocaleLowerCase("tr-TR").includes(qLow)) return false;
      return true;
    });
  };
  const stVal = window.__inboxSt || "";
  const ftVal = window.__inboxFt || "";
  const prVal = window.__inboxPr || "";
  const filtered = getFilteredSubs();

  const sel = filtered.find((x) => x.id === selectedSubId) || filtered[0] || null;
  if (sel) selectedSubId = sel.id;
  const unreadTotal = submissions.filter((s) => !s.isArchived && s.status !== "spam" && !s.isRead).length;
  const notes = sel ? getNotes(sel) : [];
  const tags = sel && Array.isArray(sel.tags) ? sel.tags : [];

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Gelen Kutusu</h1><p id="inbCountText">Canlı senkronize form başvuruları (${filtered.length} kayıt gösteriliyor).</p></div>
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
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid #E2E8F0;background:#F8FAFC;">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#334155;cursor:pointer;">
            <input type="checkbox" id="inbSelectAll" ${filtered.length && filtered.every((s) => selectedSubIds.has(s.id)) ? "checked" : ""} />
            Tümünü Seç ${selectedSubIds.size ? `(${selectedSubIds.size})` : ""}
          </label>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" style="min-height:28px;padding:0 8px;font-size:11px;" id="inbBulkRead">Okundu</button>
            <button type="button" class="btn btn-outline btn-sm" style="min-height:28px;padding:0 8px;font-size:11px;" id="inbBulkArch">Arşiv</button>
            <button type="button" class="btn btn-danger btn-sm" style="min-height:28px;padding:0 8px;font-size:11px;" id="inbBulkSpam">Spam</button>
            <button type="button" class="btn btn-danger btn-sm" style="min-height:28px;padding:0 8px;font-size:11px;" id="inbBulkDel">Sil</button>
          </div>
        </div>
        <div id="inbListRows">${filtered.map((s) => `
          <div class="inbox-item ${sel?.id === s.id ? "active" : ""} ${!s.isRead ? "unread" : ""}" data-sid="${esc(s.id)}" style="display:flex;gap:8px;align-items:flex-start;">
            <input type="checkbox" data-sub-sel="${esc(s.id)}" ${selectedSubIds.has(s.id) ? "checked" : ""} style="margin-top:4px;flex-shrink:0;" />
            <div style="min-width:0;flex:1;">
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                <strong class="ii-name" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.fullName)}</strong>
                <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                  <span class="pill ${statusMeta(s.status).badge}">${statusMeta(s.status).label}</span>
                  <button type="button" class="btn btn-danger btn-sm" style="min-height:22px;padding:0 6px;font-size:11px;" title="Form mesajını sil" data-sub-quickdel="${esc(s.id)}">×</button>
                </div>
              </div>
              <div style="font-size:11.5px;color:#475569;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.courseTitle || formTypeLabel(s.formType))}</div>
              <div style="display:flex;justify-content:space-between;gap:6px;font-size:11px;color:#475569;margin-top:4px;">
                <span>${esc(s.referenceNumber || "-")} • ${esc(formTypeLabel(s.formType))}</span>
                <span>${fmtDate(s.createdAt).slice(0, 10)}</span>
              </div>
            </div>
          </div>`).join("") || `<div class="empty-state">Bu filtreye uygun başvuru yok.</div>`}</div>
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
              <div style="font-size:12px;color:#334155;margin-top:3px;"><code>${esc(sel.referenceNumber || "-")}</code> • ${esc(formTypeLabel(sel.formType))} • ${fmtDate(sel.createdAt)}</div>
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
            <div style="font-size:11.5px;color:#334155;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:10px;">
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
              `).join("") || `<div style="font-size:12px;color:#334155;padding:6px 0;">Henüz dahili not eklenmemiş.</div>`}
            </div>
          </div>
        ` : `<div class="empty-state">İncelemek için soldan bir form başvurusu seçin.</div>`}
      </div>
    </div>
  `;

  document.getElementById("inbTabAll")?.addEventListener("click", () => { inboxFilterMode = "active"; renderInbox(el); });
  document.getElementById("inbTabUnread")?.addEventListener("click", () => { inboxFilterMode = "unread"; renderInbox(el); });
  document.getElementById("csvExportBtn")?.addEventListener("click", () => exportSubmissionsCsv(filtered));

  const bindInboxRows = () => {
    el.querySelectorAll("[data-sub-sel]").forEach((cb) => {
      cb.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = cb.dataset.subSel;
        if (cb.checked) selectedSubIds.add(id);
        else selectedSubIds.delete(id);
        renderInbox(el);
      });
    });
    el.querySelectorAll("[data-sub-quickdel]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.dataset.subQuickdel;
        const item = submissions.find((x) => x.id === id);
        if (!confirm(`${item?.fullName || "Bu"} form mesajını kalıcı olarak silmek istiyor musunuz?`)) return;
        try {
          await deleteDoc(doc(db, "form_submissions", id));
          selectedSubIds.delete(id);
          if (selectedSubId === id) selectedSubId = null;
          toast("Form mesajı silindi.");
        } catch (err) { toast(err?.message || "Silme başarısız.", true); }
      });
    });
    el.querySelectorAll("[data-sid]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        selectedSubId = btn.dataset.sid;
        const item = submissions.find((x) => x.id === selectedSubId);
        if (item && !item.isRead) {
          updateDoc(doc(db, "form_submissions", item.id), { isRead: true, updatedAt: serverTimestamp() }).catch(() => {});
        }
        renderInbox(el);
      });
    });
  };
  const updateInboxListOnly = debounce(() => {
    const box = document.getElementById("inbListRows");
    const cnt = document.getElementById("inbCountText");
    if (!box) return;
    const nextList = getFilteredSubs();
    if (cnt) cnt.textContent = `Canlı senkronize form başvuruları (${nextList.length} kayıt gösteriliyor).`;
    box.innerHTML = nextList.map((s) => `
      <div class="inbox-item ${selectedSubId === s.id ? "active" : ""} ${!s.isRead ? "unread" : ""}" data-sid="${esc(s.id)}" style="display:flex;gap:8px;align-items:flex-start;">
        <input type="checkbox" data-sub-sel="${esc(s.id)}" ${selectedSubIds.has(s.id) ? "checked" : ""} style="margin-top:4px;flex-shrink:0;" />
        <div style="min-width:0;flex:1;">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
            <strong class="ii-name" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.fullName)}</strong>
            <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
              <span class="pill ${statusMeta(s.status).badge}">${statusMeta(s.status).label}</span>
              <button type="button" class="btn btn-danger btn-sm" style="min-height:22px;padding:0 6px;font-size:11px;" title="Form mesajını sil" data-sub-quickdel="${esc(s.id)}">×</button>
            </div>
          </div>
          <div style="font-size:11.5px;color:#475569;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.courseTitle || formTypeLabel(s.formType))}</div>
          <div style="display:flex;justify-content:space-between;gap:6px;font-size:11px;color:#475569;margin-top:4px;">
            <span>${esc(s.referenceNumber || "-")} • ${esc(formTypeLabel(s.formType))}</span>
            <span>${fmtDate(s.createdAt).slice(0, 10)}</span>
          </div>
        </div>
      </div>`).join("") || `<div class="empty-state">Bu filtreye uygun başvuru yok.</div>`;
    bindInboxRows();
  }, 90);

  document.getElementById("inbSearch")?.addEventListener("input", (e) => {
    window.__inboxQ = e.target.value;
    updateInboxListOnly();
  });
  document.getElementById("inbFormType")?.addEventListener("change", (e) => { window.__inboxFt = e.target.value; renderInbox(el); });
  document.getElementById("inbStatus")?.addEventListener("change", (e) => { window.__inboxSt = e.target.value; renderInbox(el); });
  document.getElementById("inbPriority")?.addEventListener("change", (e) => { window.__inboxPr = e.target.value; renderInbox(el); });

  document.getElementById("inbSelectAll")?.addEventListener("change", (e) => {
    const visible = getFilteredSubs();
    if (e.target.checked) visible.forEach((s) => selectedSubIds.add(s.id));
    else visible.forEach((s) => selectedSubIds.delete(s.id));
    renderInbox(el);
  });
  bindInboxRows();
  const getPickedSubs = () => {
    const visibleIds = new Set(getFilteredSubs().map((s) => s.id));
    return [...selectedSubIds].filter((id) => visibleIds.has(id));
  };
  document.getElementById("inbBulkRead")?.addEventListener("click", async () => {
    const ids = getPickedSubs();
    if (!ids.length) return toast("Önce form mesajı seçin.", true);
    try {
      await Promise.all(ids.map((id) => updateDoc(doc(db, "form_submissions", id), { isRead: true, updatedAt: serverTimestamp() })));
      selectedSubIds.clear();
      toast(`${ids.length} mesaj okundu işaretlendi.`);
    } catch (err) { toast(err?.message || "Toplu işlem başarısız.", true); }
  });
  document.getElementById("inbBulkArch")?.addEventListener("click", async () => {
    const ids = getPickedSubs();
    if (!ids.length) return toast("Önce form mesajı seçin.", true);
    try {
      await Promise.all(ids.map((id) => updateDoc(doc(db, "form_submissions", id), { isArchived: true, updatedAt: serverTimestamp() })));
      selectedSubIds.clear();
      selectedSubId = null;
      toast(`${ids.length} mesaj arşivlendi.`);
    } catch (err) { toast(err?.message || "Toplu arşivleme başarısız.", true); }
  });
  document.getElementById("inbBulkSpam")?.addEventListener("click", async () => {
    const ids = getPickedSubs();
    if (!ids.length) return toast("Önce form mesajı seçin.", true);
    try {
      await Promise.all(ids.map((id) => updateDoc(doc(db, "form_submissions", id), { status: "spam", updatedAt: serverTimestamp() })));
      selectedSubIds.clear();
      selectedSubId = null;
      toast(`${ids.length} mesaj spam olarak işaretlendi.`);
    } catch (err) { toast(err?.message || "İşlem başarısız.", true); }
  });
  document.getElementById("inbBulkDel")?.addEventListener("click", async () => {
    const ids = getPickedSubs();
    if (!ids.length) return toast("Önce form mesajı seçin.", true);
    if (!confirm(`Seçilen ${ids.length} form mesajını kalıcı olarak silmek istiyor musunuz?`)) return;
    try {
      await Promise.all(ids.map((id) => deleteDoc(doc(db, "form_submissions", id))));
      selectedSubIds.clear();
      selectedSubId = null;
      toast(`${ids.length} form mesajı silindi.`);
    } catch (err) { toast(err?.message || "Toplu silme başarısız.", true); }
  });

  if (sel) {
    document.getElementById("detStatus")?.addEventListener("change", async (e) => {
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), { status: e.target.value, isRead: true, updatedAt: serverTimestamp() });
        toast("Durum güncellendi.");
      } catch (err) { toast(err?.message || "Durum güncellenemedi.", true); }
    });
    document.getElementById("detPriority")?.addEventListener("change", async (e) => {
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), { priority: e.target.value, updatedAt: serverTimestamp() });
        toast("Öncelik güncellendi.");
      } catch (err) { toast(err?.message || "Öncelik güncellenemedi.", true); }
    });
    document.getElementById("btnToggleRead")?.addEventListener("click", async () => {
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), { isRead: !sel.isRead, updatedAt: serverTimestamp() });
        toast(!sel.isRead ? "Okundu olarak işaretlendi." : "Okunmadı olarak işaretlendi.");
      } catch (err) { toast(err?.message || "İşlem başarısız.", true); }
    });
    document.getElementById("btnSaveCallback")?.addEventListener("click", async () => {
      const val = document.getElementById("detCallback").value;
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), {
          callbackAt: val ? new Date(val).toISOString() : "",
          status: val && sel.status === "new" ? "callback_later" : sel.status,
          updatedAt: serverTimestamp(),
        });
        toast(val ? "Geri arama planlandı." : "Geri arama temizlendi.");
      } catch (err) { toast(err?.message || "Geri arama kaydedilemedi.", true); }
    });
    document.getElementById("btnMailReply")?.addEventListener("click", async () => {
      const tplVal = document.getElementById("detTemplate")?.value;
      const bodyTxt = tplVal !== "" && tplVal !== undefined ? REPLY_TEMPLATES[Number(tplVal)].text(sel) : REPLY_TEMPLATES[0].text(sel);
      try {
        const mc = await ensureMailCenter();
        mc.openCompose({
          to: sel.email,
          subject: `${sel.courseTitle || "Doç. Dr. Onur Özbay"} — ${sel.referenceNumber || "Bilgi Talebiniz"}`,
          body: bodyTxt,
        });
      } catch {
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
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), { notes: nextNotes, staffNote: noteText, updatedAt: serverTimestamp() });
        toast("Not görüşme geçmişine eklendi.");
      } catch (err) { toast(err?.message || "Not eklenemedi.", true); }
    });
    document.getElementById("btnArchive")?.addEventListener("click", async () => {
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), { isArchived: true, updatedAt: serverTimestamp() });
        selectedSubId = null;
        toast("Başvuru arşivlendi.");
      } catch (err) { toast(err?.message || "Arşivleme başarısız.", true); }
    });
    document.getElementById("btnSpam")?.addEventListener("click", async () => {
      try {
        await updateDoc(doc(db, "form_submissions", sel.id), { status: "spam", updatedAt: serverTimestamp() });
        selectedSubId = null;
        toast("Spam olarak işaretlendi.");
      } catch (err) { toast(err?.message || "İşlem başarısız.", true); }
    });
    document.getElementById("btnDelete")?.addEventListener("click", async () => {
      if (!confirm(`${sel.fullName} kaydını kalıcı olarak silmek istediğinize emin misiniz?`)) return;
      try {
        await deleteDoc(doc(db, "form_submissions", sel.id));
        selectedSubIds.delete(sel.id);
        selectedSubId = null;
        toast("Kayıt kalıcı olarak silindi.");
      } catch (err) { toast(err?.message || "Silme başarısız.", true); }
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
              <span style="color:#334155;">${esc(l.courseTitle || formTypeLabel(l.formType))}</span>
              ${l.phone ? `<span style="color:#475569;font-size:11px;">${esc(l.phone)}</span>` : ""}
              ${l.callbackAt ? `<span class="pill pill-warn" style="width:fit-content;">⏰ ${fmtDate(l.callbackAt).slice(0, 16)}</span>` : ""}
              <div style="display:flex;gap:6px;align-items:center;">
                <select class="select" style="flex:1;min-height:32px;font-size:11.5px;padding:4px 8px;" data-leadid="${esc(l.id)}">
                  ${CRM_STATUSES.map((o) => `<option value="${o.value}" ${o.value === l.status ? "selected" : ""}>${o.label}</option>`).join("")}
                </select>
                <button type="button" class="btn btn-danger btn-sm" style="min-height:32px;padding:0 8px;font-size:11px;" title="Kaydı sil" data-crm-del="${esc(l.id)}">Sil</button>
              </div>
            </div>`).join("") || `<div style="font-size:12px;color:#334155;text-align:center;padding:12px;">Boş</div>`}
          </div>`;
        }).join("")}
      </div>
    ` : `
      <div class="card table-wrap">
        <table>
          <thead><tr><th>No</th><th>Ad Soyad</th><th>Telefon</th><th>Form</th><th>Hizmet</th><th>Öncelik</th><th>Durum</th><th>İşlem</th></tr></thead>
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
              <td><button type="button" class="btn btn-danger btn-sm" data-crm-del="${esc(l.id)}">Sil</button></td>
            </tr>`).join("") || `<tr><td colspan="8" class="empty-state">Henüz aday yok.</td></tr>`}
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
  el.querySelectorAll("[data-crm-del]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.crmDel;
      const item = submissions.find((x) => x.id === id);
      if (!confirm(`${item?.fullName || "Bu"} kaydını kalıcı olarak silmek istiyor musunuz?`)) return;
      try {
        await deleteDoc(doc(db, "form_submissions", id));
        selectedSubIds.delete(id);
        if (selectedSubId === id) selectedSubId = null;
        toast("Kayıt silindi.");
      } catch (err) { toast(err?.message || "Silme başarısız.", true); }
    });
  });
  el.querySelectorAll("[data-leadid]").forEach((sel) => {
    sel.addEventListener("change", async (e) => {
      try {
        await updateDoc(doc(db, "form_submissions", sel.dataset.leadid), { status: e.target.value, updatedAt: serverTimestamp() });
        toast("CRM aşaması güncellendi.");
      } catch (err) { toast(err?.message || "CRM aşaması güncellenemedi.", true); }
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
                <button class="btn btn-danger btn-sm" data-cb-del="${esc(s.id)}">Sil</button>
              </td>
            </tr>`;
          }).join("") || `<tr><td colspan="6" class="empty-state">Bekleyen geri arama yok. Gelen kutusundan herhangi bir başvuruya tarih atayabilirsiniz.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
  el.querySelectorAll("[data-cb-open]").forEach((b) => b.addEventListener("click", () => setView("inbox", { selectedSubId: b.dataset.cbOpen })));
  el.querySelectorAll("[data-cb-del]").forEach((b) => b.addEventListener("click", async () => {
    const id = b.dataset.cbDel;
    const item = submissions.find((x) => x.id === id);
    if (!confirm(`${item?.fullName || "Bu"} geri arama kaydını kalıcı olarak silmek istiyor musunuz?`)) return;
    try {
      await deleteDoc(doc(db, "form_submissions", id));
      selectedSubIds.delete(id);
      if (selectedSubId === id) selectedSubId = null;
      toast("Kayıt silindi.");
    } catch (err) { toast(err?.message || "Silme başarısız.", true); }
  }));
}

function renderArchive(el) {
  const list = submissions.filter((s) => s.isArchived || s.status === "spam");
  const spamList = list.filter((s) => s.status === "spam");
  el.innerHTML = `
    <div class="page-head">
      <div><h1>Arşiv &amp; Spam</h1><p>Arşivlenmiş veya spam işaretli kayıtlar (${list.length} kayıt, ${spamList.length} spam).</p></div>
      ${list.length ? `<div class="head-actions">
        ${spamList.length ? `<button type="button" class="btn btn-danger btn-sm" id="archClearSpamBtn">Tüm Spamları Sil (${spamList.length})</button>` : ""}
        <button type="button" class="btn btn-danger btn-sm" id="archClearAllBtn">Tümünü Kalıcı Sil (${list.length})</button>
      </div>` : ""}
    </div>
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
    try {
      await updateDoc(doc(db, "form_submissions", b.dataset.restore), { isArchived: false, status: "new", updatedAt: serverTimestamp() });
      toast("Kayıt gelen kutusuna geri alındı.");
    } catch (err) { toast(err?.message || "Geri alma başarısız.", true); }
  }));
  el.querySelectorAll("[data-harddel]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Bu kaydı kalıcı olarak silmek istiyor musunuz?")) return;
    try {
      await deleteDoc(doc(db, "form_submissions", b.dataset.harddel));
      toast("Kayıt silindi.");
    } catch (err) { toast(err?.message || "Silme başarısız.", true); }
  }));
  document.getElementById("archClearSpamBtn")?.addEventListener("click", async () => {
    if (!confirm(`${spamList.length} spam kaydı kalıcı olarak silinecek. Devam edilsin mi?`)) return;
    try {
      await Promise.all(spamList.map((s) => deleteDoc(doc(db, "form_submissions", s.id))));
      toast(`${spamList.length} spam kaydı silindi.`);
    } catch (err) { toast(err?.message || "Toplu silme başarısız.", true); }
  });
  document.getElementById("archClearAllBtn")?.addEventListener("click", async () => {
    if (!confirm(`Arşiv ve spam altındaki ${list.length} kayıt kalıcı olarak silinecek. Devam edilsin mi?`)) return;
    try {
      await Promise.all(list.map((s) => deleteDoc(doc(db, "form_submissions", s.id))));
      toast(`${list.length} kayıt kalıcı olarak silindi.`);
    } catch (err) { toast(err?.message || "Toplu silme başarısız.", true); }
  });
}

function renderCourses(el) {
  const q = (window.__crsQ || "").toLocaleLowerCase("tr-TR");
  const catFilter = window.__crsCat || "";
  const editing = customCourses.find((c) => c.id === editingCourseId) || null;
  const baseList = [
    ...(catalogData.featuredPrograms || []).map((c) => ({ title: c.title, category: c.category, hours: c.hours, price: c.isFree ? 0 : c.price, status: "published", source: "vitrin" })),
    ...(catalogData.programs || []).map((p) => ({ title: p.t, category: p.cn, hours: 0, price: 0, status: "draft", source: "katalog" })),
  ];
  const merged = [
    ...customCourses.map((c) => ({ id: c.id, title: c.title, category: c.category || "Genel", hours: c.hours || 0, price: c.price || 0, status: c.status || "published", targetUrl: c.targetUrl || "", summary: c.summary || "", source: "panel" })),
    ...baseList,
  ];
  const filtered = merged.filter((m) => {
    if (catFilter && m.category !== catFilter) return false;
    if (q && !`${m.title} ${m.category}`.toLocaleLowerCase("tr-TR").includes(q)) return false;
    return true;
  });

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Hizmet Yönetimi</h1><p>Toplam ${merged.length.toLocaleString("tr-TR")} hizmet (${customCourses.length} panelden eklenen). Yayındaki panel hizmetleri <code>/</code> ve <code>/hizmetler</code> sayfalarında otomatik görünür.</p></div>
      <div class="head-actions"><a href="/hizmetler" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Canlı Hizmetler ↗</a></div>
    </div>
    <div class="card card-pad" style="margin-bottom:16px;">
      <h3 style="font-size:15px;margin-bottom:12px;">${editing ? `Hizmeti Düzenle: ${esc(editing.title)}` : "Yeni Hizmet Ekle"}</h3>
      <form id="newCourseForm" class="form-grid">
        <div class="field"><label>Hizmet Adı *</label><input id="ncTitle" class="input" required value="${esc(editing?.title || "")}" placeholder="Örn: Bina Performans Analizi" /></div>
        <div class="field"><label>Kategori</label>
          <select id="ncCat" class="select">
            ${(catalogData.categories || [{ name: "Genel" }]).map((c) => `<option value="${esc(c.name)}" ${editing?.category === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field"><label>Süre (Saat)</label><input id="ncHours" type="number" class="input" value="${Number(editing?.hours ?? 20)}" min="0" /></div>
        <div class="field"><label>Fiyat (TRY, 0 = Teklif)</label><input id="ncPrice" type="number" class="input" value="${Number(editing?.price ?? 0)}" min="0" /></div>
        <div class="field"><label>Yayın Durumu</label>
          <select id="ncStatus" class="select">
            <option value="published" ${(editing?.status || "published") === "published" ? "selected" : ""}>Yayında (Canlı Sitede Görünür)</option>
            <option value="draft" ${editing?.status === "draft" ? "selected" : ""}>Hazırlık (Gizli)</option>
          </select>
        </div>
        <div class="field"><label>Hedef Sayfa / Link (opsiyonel)</label><input id="ncUrl" class="input" value="${esc(editing?.targetUrl || "/iletisim")}" placeholder="/iletisim veya https://..." /></div>
        <div class="field" style="grid-column:1/-1;"><label>Kısa Açıklama</label><input id="ncSummary" class="input" value="${esc(editing?.summary || "")}" placeholder="Hizmetin kapsamı hakkında kısa özet..." /></div>
        <div class="field" style="grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;">
          ${editing ? `<button type="button" id="crsCancelEditBtn" class="btn btn-outline">İptal</button>` : ""}
          <button type="submit" class="btn btn-primary">${editing ? "Değişiklikleri Kaydet" : "Hizmeti Kaydet"}</button>
        </div>
      </form>
    </div>
    <div class="card">
      <div class="toolbar">
        <input id="crsSearch" class="input" style="max-width:300px;" placeholder="Hizmet veya kategori ara..." value="${esc(window.__crsQ || "")}" />
        <select id="crsCatFilter" class="select" style="max-width:240px;">
          <option value="">Tüm Kategoriler</option>
          ${(catalogData.categories || []).map((c) => `<option value="${esc(c.name)}" ${catFilter === c.name ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
        </select>
        <span id="crsCount" style="font-size:12px;color:#334155;font-weight:600;">${filtered.length.toLocaleString("tr-TR")} sonuç</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Hizmet Adı</th><th>Kategori</th><th>Süre</th><th>Ücret</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody id="crsTbody">
            ${filtered.slice(0, 80).map((c) => `
              <tr>
                <td><strong>${esc(c.title)}</strong></td>
                <td>${esc(c.category)}</td>
                <td>${c.hours ? c.hours + " sa" : "-"}</td>
                <td>${c.price > 0 ? c.price.toLocaleString("tr-TR") + " ₺" : "Teklif"}</td>
                <td><span class="pill ${c.status === "published" ? "pill-won" : "pill-muted"}">${c.status === "published" ? "Yayında" : "Hazırlık"}</span></td>
                <td>${c.id ? `<div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" data-editcrs="${esc(c.id)}">Düzenle</button><button class="btn btn-outline btn-sm" data-togcrs="${esc(c.id)}" data-curst="${c.status}">${c.status === "published" ? "Gizle" : "Yayınla"}</button><button class="btn btn-danger btn-sm" data-delcrs="${esc(c.id)}">Sil</button></div>` : "-"}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("crsCancelEditBtn")?.addEventListener("click", () => { editingCourseId = ""; renderCourses(el); });
  const bindCourseRows = () => {
    el.querySelectorAll("[data-editcrs]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingCourseId = btn.dataset.editcrs;
        renderCourses(el);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    el.querySelectorAll("[data-togcrs]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const next = btn.dataset.curst === "published" ? "draft" : "published";
        try {
          await updateDoc(doc(db, "courses", btn.dataset.togcrs), { status: next });
          await reloadCmsCollection("courses");
          toast(next === "published" ? "Hizmet yayına alındı." : "Hizmet hazırlık durumuna alındı.");
        } catch (err) { toast(err?.message || "Durum değiştirilemedi.", true); }
      });
    });
    el.querySelectorAll("[data-delcrs]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("Bu hizmeti silmek istediğinize emin misiniz?")) return;
        try {
          await deleteDoc(doc(db, "courses", btn.dataset.delcrs));
          await reloadCmsCollection("courses");
          toast("Hizmet silindi.");
        } catch (err) { toast(err?.message || "Hizmet silinemedi.", true); }
      });
    });
  };
  const updateCourseRowsOnly = debounce(() => {
    const tbody = document.getElementById("crsTbody");
    const cnt = document.getElementById("crsCount");
    if (!tbody) return;
    const qLow = (window.__crsQ || "").toLocaleLowerCase("tr-TR");
    const nextRows = merged.filter((m) => (!catFilter || m.category === catFilter) && (!qLow || `${m.title} ${m.category}`.toLocaleLowerCase("tr-TR").includes(qLow)));
    if (cnt) cnt.textContent = `${nextRows.length.toLocaleString("tr-TR")} sonuç`;
    tbody.innerHTML = nextRows.slice(0, 80).map((c) => `
      <tr>
        <td><strong>${esc(c.title)}</strong></td>
        <td>${esc(c.category)}</td>
        <td>${c.hours ? c.hours + " sa" : "-"}</td>
        <td>${c.price > 0 ? c.price.toLocaleString("tr-TR") + " ₺" : "Teklif"}</td>
        <td><span class="pill ${c.status === "published" ? "pill-won" : "pill-muted"}">${c.status === "published" ? "Yayında" : "Hazırlık"}</span></td>
        <td>${c.id ? `<div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" data-editcrs="${esc(c.id)}">Düzenle</button><button class="btn btn-outline btn-sm" data-togcrs="${esc(c.id)}" data-curst="${c.status}">${c.status === "published" ? "Gizle" : "Yayınla"}</button><button class="btn btn-danger btn-sm" data-delcrs="${esc(c.id)}">Sil</button></div>` : "-"}</td>
      </tr>`).join("");
    bindCourseRows();
  }, 90);
  document.getElementById("crsSearch")?.addEventListener("input", (e) => {
    window.__crsQ = e.target.value;
    updateCourseRowsOnly();
  });
  document.getElementById("crsCatFilter")?.addEventListener("change", (e) => { window.__crsCat = e.target.value; renderCourses(el); });
  document.getElementById("newCourseForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("ncTitle").value.trim();
    if (!title) return;
    const payload = {
      tenantId: TENANT_ID,
      title,
      summary: document.getElementById("ncSummary").value.trim(),
      category: document.getElementById("ncCat").value,
      hours: Number(document.getElementById("ncHours").value || 0),
      price: Number(document.getElementById("ncPrice").value || 0),
      targetUrl: document.getElementById("ncUrl").value.trim() || "/iletisim",
      status: document.getElementById("ncStatus").value,
      updatedAt: serverTimestamp(),
    };
    try {
      if (editingCourseId) {
        await setDoc(doc(db, "courses", editingCourseId), payload, { merge: true });
        toast("Hizmet güncellendi.");
      } else {
        await addDoc(collection(db, "courses"), { ...payload, createdAt: serverTimestamp() });
        toast("Yeni hizmet kaydedildi.");
      }
      editingCourseId = "";
      await reloadCmsCollection("courses");
    } catch (err) { toast(err?.message || "Hizmet kaydedilemedi.", true); }
  });
  bindCourseRows();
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
            <div style="font-size:13px;color:#475569;margin-top:3px;">info@onurozbay.com.tr — E-posta/Şifre ile giriş, CRM, E-posta Merkezi ve site yönetimi yetkili.</div>
          </div>
          <span class="pill pill-teal">Admin</span>
        </div>
      </div>
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:14.5px;color:#0B2239;">Kurumsal Admin — ONOVA Akademi</strong>
            <div style="font-size:13px;color:#475569;margin-top:3px;">info@onovaakademi.com.tr — E-posta/Şifre ile giriş, CRM, E-posta Merkezi ve site yönetimi yetkili.</div>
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
          <div style="font-size:12.5px;color:#334155;">Yeni form mesajı düştüğünde kısa uyarı sesi çalar.</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="testSoundBtn" class="btn btn-outline btn-sm">Sesi Test Et</button>
          <button id="toggleSoundBtn" class="btn ${soundEnabled ? "btn-teal" : "btn-outline"} btn-sm">${soundEnabled ? "Açık" : "Kapalı"}</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <strong style="color:#0B2239;">Masaüstü Bildirimi</strong>
          <div style="font-size:12.5px;color:#334155;">Tarayıcı sekmesi arka plandayken bildirim gösterir (İzin durumu: <strong>${perm}</strong>).</div>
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
  const totalCatalog = featured.length + programs.length;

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
        <td style="font-weight:600;"><a href="/hizmetler/${esc(c.slug)}" target="_blank" rel="noopener" style="color:#1D4ED8;">${esc(c.title)}</a></td>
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
    ["Biyografi", "/biyografi"],
    ["Hizmetler (7 alt sayfa)", "/hizmetler"],
    ["Eğitimler & Tatbikatlar", "/egitimler"],
    ["Yayınlar (10 kitap sayfası)", "/yayinlar"],
    ["Yazılar (6 makale)", "/yazilar"],
    ["SSS", "/sss"],
    ["KVKK & Gizlilik", "/kvkk"],
    ["İletişim", "/iletisim"],
  ];

  const geoFiles = [
    ["robots.txt", "/robots.txt"],
    ["llms.txt", "/llms.txt"],
    ["llms-full.txt", "/llms-full.txt"],
    ["entity.jsonld", "/entity.jsonld"],
    ["feed.xml (RSS)", "/feed.xml"],
    ["security.txt", "/.well-known/security.txt"],
    ["catalog-data.json", "/catalog-data.json"],
    ["sitemap.xml", "/sitemap.xml"],
  ];

  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>SEO &amp; GEO Merkezi</h1>
        <p>Teknik SEO, Schema.org Knowledge Graph, RSS, AI okunabilir kaynaklar ve canlı HTTP sağlık kontrolü. Bağlanmamış harici servisler açıkça işaretlenir; uydurma trafik rakamı üretilmez.</p>
      </div>
      <div class="head-actions">
        <a href="https://search.google.com/test/rich-results?url=https%3A%2F%2Fwww.onurozbay.com.tr%2F" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Rich Results Test ↗</a>
        <a href="https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fwww.onurozbay.com.tr%2F" target="_blank" rel="noopener" class="btn btn-outline btn-sm">PageSpeed ↗</a>
        <button id="seoHealthRunBtn" class="btn btn-primary btn-sm" type="button">Canlı SEO &amp; GEO Kontrolü Çalıştır</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="card kpi"><div class="kpi-label">Yayındaki Statik Sayfa</div><div class="kpi-val">${32 + cmsPosts.filter((p) => p.status === "published").length}</div><div class="kpi-sub">32 statik + ${cmsPosts.filter((p) => p.status === "published").length} CMS yazı</div></div>
      <div class="card kpi"><div class="kpi-label">Hizmet Başlığı</div><div class="kpi-val">${totalCatalog.toLocaleString("tr-TR")}</div><div class="kpi-sub">Hizmet sayfalarında taranabilir HTML</div></div>
      <div class="card kpi"><div class="kpi-label">GEO / AI Dosyaları</div><div class="kpi-val">${geoFiles.length}</div><div class="kpi-sub">llms, entity.jsonld, RSS, sitemap</div></div>
      <div class="card kpi"><div class="kpi-label">İç Kalite Uyarıları</div><div class="kpi-val" style="color:${(forbiddenHitCount + duplicateTitleCount + missingMetaCount) > 0 ? "#B45309" : "#166534"}">${forbiddenHitCount + duplicateTitleCount + shortSummaryCount + missingMetaCount}</div><div class="kpi-sub">${duplicateTitleCount} tekrar başlık · ${forbiddenHitCount} iddia uyarısı</div></div>
    </div>

    <div id="seoHealthBox" class="card card-pad" style="margin-bottom:18px;display:none;"></div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:18px;">
      <div class="card card-pad">
        <h3 style="margin:0 0 8px;">B. Google Search Console &amp; Organik Veri</h3>
        <p style="font-size:13px;color:#475569;margin:0 0 10px;"><strong>Durum: Entegrasyon gerekli</strong> — Gerçek tıklama, gösterim, CTR, ortalama konum, organik satış ve dönüşüm verisi için Google Search Console (<code>https://www.onurozbay.com.tr/</code>) ve GA4 bağlantısı henüz kurulmamıştır.</p>
        <p style="font-size:12.5px;color:#334155;margin:0;">Yapay zekâ yönlendirme (ChatGPT, Perplexity, Gemini, Copilot), Microsoft Clarity ve PageSpeed Insights API metrikleri de bağlantı sağlanana kadar "Entegrasyon gerekli" olarak raporlanır.</p>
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
        <p style="font-size:12px;color:#334155;margin:12px 0 0;">Not: <code>catalog-data.json</code> yardımcı bir kaynaktır; sıralama veya yapay zekâ görünürlük garantisi olarak sunulmaz.</p>
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:18px;">
      <h3 style="margin:0 0 6px;">D &amp; F. Hizmet Bazlı SEO ve İçerik Kalite Denetimi</h3>
      <p style="font-size:12.5px;color:#334155;margin:0 0 12px;">İç kalite puanı (Google sıralama puanı değildir): 100 üzerinden; eksik/kısa özet (-15), eksik görsel (-15), eksik sayfa bağlantısı (-15), doğrulanmamış iddia (-15). Tekrar başlık sayısı: <strong>${duplicateTitleCount}</strong>.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Hizmet</th><th>Kategori</th><th>Süre</th><th>Ücret</th><th>Özet</th><th>Uyarılar</th><th>İç Puan</th></tr></thead>
          <tbody>${courseRows || `<tr><td colspan="7" style="color:#334155;">Katalog yükleniyor...</td></tr>`}</tbody>
        </table>
      </div>
    </div>

    <div class="card card-pad">
      <h3 style="margin:0 0 6px;">İçerik Üretim &amp; Doğrulama İlkesi</h3>
      <p style="font-size:13px;color:#475569;margin:0;">Hizmet, kitap ve yazı sayfaları sitede taranabilir HTML olarak yer alır. Dashboard → <strong>Yazılar / Blog</strong> bölümünden eklediğiniz yazılar anında <code>/yazilar</code> ve <code>/yazi?slug=...</code> adresinde yayınlanır.</p>
    </div>
  `;

  document.getElementById("seoHealthRunBtn")?.addEventListener("click", async () => {
    const box = document.getElementById("seoHealthBox");
    if (!box) return;
    box.style.display = "block";
    box.innerHTML = `<strong style="color:#0B2239;">Canlı HTTP &amp; GEO kontrolü çalışıyor...</strong>`;
    const urls = [
      ["/", 200],
      ["/robots.txt", 200],
      ["/sitemap.xml", 200],
      ["/llms.txt", 200],
      ["/llms-full.txt", 200],
      ["/entity.jsonld", 200],
      ["/feed.xml", 200],
      ["/manifest.webmanifest", 200],
      ["/.well-known/security.txt", 200],
      ["/assets/img/onova-akademi-logo.png", 200],
      ["/assets/pdf/balans.pdf", 200],
      ["/assets/pdf/afet-yonetim-rehberi.pdf", 200],
      ["/404-kontrol-testi", 404],
    ];
    const results = await Promise.all(urls.map(async ([u, expect]) => {
      const t0 = performance.now();
      try {
        const res = await fetch(u, { cache: "no-store" });
        const ms = Math.round(performance.now() - t0);
        let schemaOk = null;
        if (u === "/entity.jsonld" && res.ok) {
          const parsed = await res.json();
          schemaOk = Array.isArray(parsed?.["@graph"]) && parsed["@graph"].length >= 4;
        }
        return { u, status: res.status, ok: res.status === expect && (schemaOk !== false), expect, ms, schemaOk };
      } catch {
        return { u, status: 0, ok: false, expect, ms: Math.round(performance.now() - t0), schemaOk: null };
      }
    }));
    const passed = results.filter((r) => r.ok).length;
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
        <h3 style="margin:0;">Canlı SEO &amp; GEO Sağlık Sonuçları</h3>
        <span class="pill ${passed === results.length ? "pill-won" : "pill-warn"}">${passed}/${results.length} başarılı</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">
        ${results.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:10px;font-size:12px;"><code>${esc(r.u)}</code><span style="display:inline-flex;gap:5px;align-items:center;"><span style="color:#334155;font-size:11px;">${r.ms}ms</span><span class="pill ${r.ok ? "pill-won" : "pill-danger"}">HTTP ${r.status}${r.schemaOk === true ? " ✓" : ""}</span></span></div>`).join("")}
      </div>`;
  });
}

function slugifyTr(s) {
  return String(s || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function renderPosts(el) {
  const editing = cmsPosts.find((p) => p.id === editingPostId) || null;
  const qVal = (window.__postQ || "").toLocaleLowerCase("tr-TR");
  const stVal = window.__postSt || "";
  const visiblePosts = cmsPosts.filter((p) => {
    if (stVal && p.status !== stVal) return false;
    if (qVal && !`${p.title || ""} ${p.category || ""} ${p.summary || ""}`.toLocaleLowerCase("tr-TR").includes(qVal)) return false;
    return true;
  });
  const sumLen = (editing?.summary || "").length;
  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Yazılar / Blog Yönetimi (CMS)</h1>
        <p>Buradan eklediğiniz ve <strong>Yayında</strong> olarak kaydettiğiniz yazılar <strong>yeniden deploy gerektirmeden</strong> anında canlı sitede (<code>/yazilar</code> ve <code>/yazi?slug=...</code>) görünür.</p>
      </div>
      <div class="head-actions">
        <a href="/yazilar" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Canlı Yazılar ↗</a>
        ${editing ? `<button id="postNewResetBtn" class="btn btn-outline btn-sm" type="button">+ Yeni Yazı</button>` : ""}
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:18px;">
      <h3 style="margin:0 0 12px;">${editing ? `Yazıyı Düzenle: ${esc(editing.title)}` : "Yeni Yazı Ekle"}</h3>
      <form id="cmsPostForm" class="form-grid">
        <div class="field"><label>Başlık *</label><input id="cpTitle" class="input" required value="${esc(editing?.title || "")}" placeholder="Örn: Deprem Öncesi Güçlendirme Kararı Nasıl Alınır?" /></div>
        <div class="field"><label>URL Slug (boşsa otomatik)</label><input id="cpSlug" class="input" value="${esc(editing?.slug || "")}" placeholder="deprem-oncesi-guclendirme" /></div>
        <div class="field"><label>Kategori</label>
          <select id="cpCat" class="select">
            ${["Deprem Güvenliği", "Bina Performansı", "Afet Yönetimi", "İş Güvenliği", "Kriz Liderliği", "Duyuru"].map((c) => `<option value="${c}" ${editing?.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </div>
        <div class="field"><label>Durum</label>
          <select id="cpStatus" class="select">
            <option value="published" ${(editing?.status || "published") === "published" ? "selected" : ""}>Yayında (Canlı)</option>
            <option value="draft" ${editing?.status === "draft" ? "selected" : ""}>Taslak (Gizli)</option>
          </select>
        </div>
        <div class="field"><label>Yayın Tarihi (Metin)</label><input id="cpDate" class="input" value="${esc(editing?.publishedAt || new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" }))}" /></div>
        <div class="field"><label>Kapak Görseli URL (opsiyonel)</label><input id="cpCover" class="input" value="${esc(editing?.coverImage || "")}" placeholder="/assets/img/onur-ozbay.jpg veya https://..." /></div>
        <div class="field" style="grid-column:1/-1;"><label style="display:flex;justify-content:space-between;align-items:center;"><span>Kısa Özet (SEO Description — 120–160 kr önerilir) *</span><span id="cpSumCount" class="pill ${sumLen >= 120 && sumLen <= 160 ? "pill-won" : "pill-warn"}">${sumLen}/160 kr</span></label><input id="cpSummary" class="input" required value="${esc(editing?.summary || "")}" placeholder="Yazının kısa özeti..." /></div>
        <div class="field" style="grid-column:1/-1;"><label>Yazı İçeriği * <span style="font-weight:400;color:#334155;">(Alt başlık için <code>## Başlık</code>, madde için <code>- madde</code>, paragraf için boş satır kullanın)</span></label><textarea id="cpContent" class="textarea" style="min-height:200px;" required placeholder="Yazı metnini buraya yazın...">${esc(editing?.content || "")}</textarea></div>
        <div class="field" style="grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;">
          ${editing ? `<button type="button" id="postCancelEditBtn" class="btn btn-outline">İptal</button>` : ""}
          <button type="submit" class="btn btn-primary">${editing ? "Değişiklikleri Kaydet" : "Yazıyı Kaydet"}</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-head"><h3 id="postCount">Yönetim Panelinden Eklenen Yazılar (${visiblePosts.length}/${cmsPosts.length})</h3></div>
      <div class="toolbar">
        <input id="postSearch" class="input" style="max-width:280px;" placeholder="Başlık, kategori veya özet ara..." value="${esc(window.__postQ || "")}" />
        <select id="postStatusFilter" class="select" style="max-width:170px;">
          <option value="">Tüm Durumlar</option>
          <option value="published" ${stVal === "published" ? "selected" : ""}>Yayında</option>
          <option value="draft" ${stVal === "draft" ? "selected" : ""}>Taslak</option>
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Başlık</th><th>Kategori</th><th>Durum</th><th>Tarih</th><th>Bağlantı</th><th>İşlem</th></tr></thead>
          <tbody id="postTbody">
            ${visiblePosts.map((p) => `<tr>
              <td><strong>${esc(p.title)}</strong></td>
              <td>${esc(p.category || "-")}</td>
              <td><span class="pill ${p.status === "published" ? "pill-won" : "pill-muted"}">${p.status === "published" ? "Yayında" : "Taslak"}</span></td>
              <td>${esc(p.publishedAt || "-")}</td>
              <td>${p.status === "published" ? `<a href="/yazi?slug=${encodeURIComponent(p.slug || p.id)}" target="_blank" rel="noopener" style="color:#1D4ED8;font-weight:700;">Aç ↗</a>` : "-"}</td>
              <td style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="btn btn-outline btn-sm" data-editpost="${esc(p.id)}">Düzenle</button>
                <button class="btn btn-outline btn-sm" data-duppost="${esc(p.id)}">Çoğalt</button>
                <button class="btn btn-outline btn-sm" data-togpost="${esc(p.id)}">${p.status === "published" ? "Taslağa Al" : "Yayınla"}</button>
                <button class="btn btn-danger btn-sm" data-delpost="${esc(p.id)}">Sil</button>
              </td>
            </tr>`).join("") || `<tr><td colspan="6" class="empty-state">Eşleşen yazı yok (6 statik makale sitede yayındadır).</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("cpSummary")?.addEventListener("input", (e) => {
    const n = e.target.value.length;
    const badge = document.getElementById("cpSumCount");
    if (badge) {
      badge.textContent = `${n}/160 kr`;
      badge.className = `pill ${n >= 120 && n <= 160 ? "pill-won" : "pill-warn"}`;
    }
  });
  const bindPostRows = () => {
    el.querySelectorAll("[data-duppost]").forEach((b) => b.onclick = async () => {
      const p = cmsPosts.find((x) => x.id === b.dataset.duppost);
      if (!p) return;
      try {
        await addDoc(collection(db, "posts"), {
          tenantId: TENANT_ID,
          title: `${p.title} (Kopya)`,
          slug: `${slugifyTr(p.slug || p.title)}-kopya-${Date.now().toString(36).slice(-4)}`,
          category: p.category || "Deprem Güvenliği",
          status: "draft",
          publishedAt: p.publishedAt || "",
          coverImage: p.coverImage || "",
          summary: p.summary || "",
          content: p.content || "",
          author: p.author || "Doç. Dr. Onur Özbay",
          updatedAtIso: new Date().toISOString(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await reloadCmsCollection("posts");
        toast("Yazı taslak olarak çoğaltıldı.");
      } catch (err) { toast(err?.message || "Çoğaltma başarısız.", true); }
    });
    el.querySelectorAll("[data-editpost]").forEach((b) => b.onclick = () => { editingPostId = b.dataset.editpost; renderPosts(el); window.scrollTo({ top: 0, behavior: "smooth" }); });
    el.querySelectorAll("[data-togpost]").forEach((b) => b.onclick = async () => {
      const p = cmsPosts.find((x) => x.id === b.dataset.togpost);
      if (!p) return;
      try {
        await updateDoc(doc(db, "posts", p.id), { status: p.status === "published" ? "draft" : "published", updatedAt: serverTimestamp() });
        await reloadCmsCollection("posts");
        toast("Yazı durumu güncellendi.");
      } catch (err) { toast(err?.message || "Durum değiştirilemedi.", true); }
    });
    el.querySelectorAll("[data-delpost]").forEach((b) => b.onclick = async () => {
      if (!confirm("Bu yazı kalıcı olarak silinsin mi?")) return;
      try {
        await deleteDoc(doc(db, "posts", b.dataset.delpost));
        await reloadCmsCollection("posts");
        toast("Yazı silindi.");
      } catch (err) { toast(err?.message || "Silme başarısız.", true); }
    });
  };
  const updatePostRowsOnly = debounce(() => {
    const tbody = document.getElementById("postTbody");
    const cnt = document.getElementById("postCount");
    if (!tbody) return;
    const qLow = (window.__postQ || "").toLocaleLowerCase("tr-TR");
    const nextRows = cmsPosts.filter((p) => (!stVal || p.status === stVal) && (!qLow || `${p.title || ""} ${p.category || ""} ${p.summary || ""}`.toLocaleLowerCase("tr-TR").includes(qLow)));
    if (cnt) cnt.textContent = `Yönetim Panelinden Eklenen Yazılar (${nextRows.length}/${cmsPosts.length})`;
    tbody.innerHTML = nextRows.map((p) => `<tr>
      <td><strong>${esc(p.title)}</strong></td>
      <td>${esc(p.category || "-")}</td>
      <td><span class="pill ${p.status === "published" ? "pill-won" : "pill-muted"}">${p.status === "published" ? "Yayında" : "Taslak"}</span></td>
      <td>${esc(p.publishedAt || "-")}</td>
      <td>${p.status === "published" ? `<a href="/yazi?slug=${encodeURIComponent(p.slug || p.id)}" target="_blank" rel="noopener" style="color:#1D4ED8;font-weight:700;">Aç ↗</a>` : "-"}</td>
      <td style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" data-editpost="${esc(p.id)}">Düzenle</button>
        <button class="btn btn-outline btn-sm" data-duppost="${esc(p.id)}">Çoğalt</button>
        <button class="btn btn-outline btn-sm" data-togpost="${esc(p.id)}">${p.status === "published" ? "Taslağa Al" : "Yayınla"}</button>
        <button class="btn btn-danger btn-sm" data-delpost="${esc(p.id)}">Sil</button>
      </td>
    </tr>`).join("") || `<tr><td colspan="6" class="empty-state">Eşleşen yazı yok (6 statik makale sitede yayındadır).</td></tr>`;
    bindPostRows();
  }, 90);
  document.getElementById("postSearch")?.addEventListener("input", (e) => {
    window.__postQ = e.target.value;
    updatePostRowsOnly();
  });
  document.getElementById("postStatusFilter")?.addEventListener("change", (e) => { window.__postSt = e.target.value; renderPosts(el); });
  bindPostRows();

  document.getElementById("cpTitle")?.addEventListener("input", (e) => {
    const slugEl = document.getElementById("cpSlug");
    if (slugEl && !editing && !slugEl.dataset.touched) slugEl.value = slugifyTr(e.target.value);
  });
  document.getElementById("cpSlug")?.addEventListener("input", (e) => { e.target.dataset.touched = "1"; });
  document.getElementById("postNewResetBtn")?.addEventListener("click", () => { editingPostId = ""; renderPosts(el); });
  document.getElementById("postCancelEditBtn")?.addEventListener("click", () => { editingPostId = ""; renderPosts(el); });

  document.getElementById("cmsPostForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("cpTitle").value.trim();
    const slug = slugifyTr(document.getElementById("cpSlug").value.trim() || title) || `yazi-${Date.now().toString(36)}`;
    const docData = {
      tenantId: TENANT_ID,
      title,
      slug,
      category: document.getElementById("cpCat").value,
      status: document.getElementById("cpStatus").value,
      publishedAt: document.getElementById("cpDate").value.trim(),
      coverImage: document.getElementById("cpCover").value.trim(),
      summary: document.getElementById("cpSummary").value.trim(),
      content: document.getElementById("cpContent").value.trim(),
      author: "Doç. Dr. Onur Özbay",
      updatedAtIso: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    };
    try {
      if (editingPostId) {
        await setDoc(doc(db, "posts", editingPostId), docData, { merge: true });
        toast("Yazı güncellendi.");
      } else {
        await addDoc(collection(db, "posts"), { ...docData, createdAt: serverTimestamp() });
        toast(docData.status === "published" ? "Yazı yayınlandı! /yazilar sayfasında hemen görünecektir." : "Yazı taslak olarak kaydedildi.");
      }
      editingPostId = "";
      await reloadCmsCollection("posts");
    } catch (err) {
      toast(err.message || "Yazı kaydedilemedi.", true);
    }
  });
}

function renderBooks(el) {
  const editing = cmsBooks.find((b) => b.id === editingBookId) || null;
  el.innerHTML = `
    <div class="page-head">
      <div><h1>Kitap &amp; Yayın Yönetimi</h1><p>Buradan eklediğiniz yeni kitaplar/PDF yayınlar <code>/yayinlar</code> sayfasında anında görünür (10 mevcut kitap sitede yayındadır).</p></div>
      <div class="head-actions"><a href="/yayinlar" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Canlı Yayınlar ↗</a></div>
    </div>
    <div class="card card-pad" style="margin-bottom:18px;">
      <h3 style="margin:0 0 12px;">${editing ? `Yayını Düzenle: ${esc(editing.title)}` : "Yeni Kitap / PDF Yayın Ekle"}</h3>
      <form id="cmsBookForm" class="form-grid">
        <div class="field"><label>Başlık *</label><input id="cbTitle" class="input" required value="${esc(editing?.title || "")}" /></div>
        <div class="field"><label>Durum</label>
          <select id="cbStatus" class="select">
            <option value="published" ${(editing?.status || "published") === "published" ? "selected" : ""}>Yayında</option>
            <option value="draft" ${editing?.status === "draft" ? "selected" : ""}>Taslak</option>
          </select>
        </div>
        <div class="field"><label>Kapak Görseli URL</label><input id="cbImg" class="input" value="${esc(editing?.image || "/assets/img/kitap-afet-yonetim-rehberi.jpg")}" /></div>
        <div class="field"><label>PDF / Dış Link URL (opsiyonel)</label><input id="cbPdf" class="input" value="${esc(editing?.pdfUrl || "")}" placeholder="/assets/pdf/... veya https://..." /></div>
        <div class="field" style="grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;">
          ${editing ? `<button type="button" id="bookCancelBtn" class="btn btn-outline">İptal</button>` : ""}
          <button type="submit" class="btn btn-primary">${editing ? "Güncelle" : "Yayın Ekle"}</button>
        </div>
      </form>
    </div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Başlık</th><th>Durum</th><th>PDF</th><th>İşlem</th></tr></thead>
        <tbody>${cmsBooks.map((b) => {
          const pdfSafe = safeHref(b.pdfUrl);
          return `<tr>
          <td><strong>${esc(b.title)}</strong></td>
          <td><span class="pill ${b.status === "published" ? "pill-won" : "pill-muted"}">${b.status === "published" ? "Yayında" : "Taslak"}</span></td>
          <td>${pdfSafe ? `<a href="${esc(pdfSafe)}" target="_blank" rel="noopener" style="color:#1D4ED8;font-weight:700;">PDF ↗</a>` : "-"}</td>
          <td style="display:flex;gap:6px;">
            <button class="btn btn-outline btn-sm" data-editbook="${esc(b.id)}">Düzenle</button>
            <button class="btn btn-outline btn-sm" data-togbook="${esc(b.id)}">${b.status === "published" ? "Taslağa Al" : "Yayınla"}</button>
            <button class="btn btn-danger btn-sm" data-delbook="${esc(b.id)}">Sil</button>
          </td>
        </tr>`;
        }).join("") || `<tr><td colspan="4" class="empty-state">Henüz panelden eklenmiş yeni yayın yok.</td></tr>`}</tbody>
      </table>
    </div>
  `;
  document.getElementById("bookCancelBtn")?.addEventListener("click", () => { editingBookId = ""; renderBooks(el); });
  document.getElementById("cmsBookForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const docData = {
      tenantId: TENANT_ID,
      title: document.getElementById("cbTitle").value.trim(),
      status: document.getElementById("cbStatus").value,
      image: document.getElementById("cbImg").value.trim(),
      pdfUrl: document.getElementById("cbPdf").value.trim(),
      updatedAt: serverTimestamp(),
    };
    try {
      if (editingBookId) await setDoc(doc(db, "books", editingBookId), docData, { merge: true });
      else await addDoc(collection(db, "books"), { ...docData, createdAt: serverTimestamp() });
      editingBookId = "";
      await reloadCmsCollection("books");
      toast("Yayın kaydedildi.");
    } catch (err) { toast(err?.message || "Yayın kaydedilemedi.", true); }
  });
  el.querySelectorAll("[data-editbook]").forEach((b) => b.onclick = () => { editingBookId = b.dataset.editbook; renderBooks(el); });
  el.querySelectorAll("[data-togbook]").forEach((b) => b.onclick = async () => {
    const item = cmsBooks.find((x) => x.id === b.dataset.togbook);
    if (!item) return;
    try {
      await updateDoc(doc(db, "books", item.id), { status: item.status === "published" ? "draft" : "published", updatedAt: serverTimestamp() });
      await reloadCmsCollection("books");
      toast("Yayın durumu güncellendi.");
    } catch (err) { toast(err?.message || "Durum değiştirilemedi.", true); }
  });
  el.querySelectorAll("[data-delbook]").forEach((b) => b.onclick = async () => {
    if (!confirm("Bu yayın silinsin mi?")) return;
    try {
      await deleteDoc(doc(db, "books", b.dataset.delbook));
      await reloadCmsCollection("books");
      toast("Yayın silindi.");
    } catch (err) { toast(err?.message || "Yayın silinemedi.", true); }
  });
}

function renderFaqs(el) {
  const editing = cmsFaqs.find((f) => f.id === editingFaqId) || null;
  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>SSS Yönetimi</h1>
        <p>Buradan eklediğiniz <strong>Yayında</strong> olan sorular yeniden deploy gerektirmeden anında <code>/</code> (Anasayfa) ve <code>/sss</code> sayfalarında görünür.</p>
      </div>
      <div class="head-actions">
        <a href="/sss" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Canlı SSS ↗</a>
        ${editing ? `<button id="faqNewBtn" class="btn btn-outline btn-sm" type="button">+ Yeni Soru</button>` : ""}
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:18px;">
      <h3 style="margin:0 0 12px;">${editing ? "Soruyu Düzenle" : "Yeni SSS Sorusu Ekle"}</h3>
      <form id="cmsFaqForm" class="form-grid">
        <div class="field" style="grid-column:1/-1;"><label>Soru *</label><input id="fqQuestion" class="input" required value="${esc(editing?.question || "")}" placeholder="Örn: Bina performans analizi raporu ne kadar sürede çıkar?" /></div>
        <div class="field"><label>Kategori</label><input id="fqCat" class="input" value="${esc(editing?.category || "Genel")}" placeholder="Genel, Yapı Güvenliği, Mevzuat..." /></div>
        <div class="field" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div><label>Sıra</label><input id="fqOrder" type="number" class="input" min="1" value="${Number(editing?.order ?? (cmsFaqs.length + 1))}" /></div>
          <div><label>Durum</label>
            <select id="fqStatus" class="select">
              <option value="published" ${(editing?.status || "published") === "published" ? "selected" : ""}>Yayında</option>
              <option value="draft" ${editing?.status === "draft" ? "selected" : ""}>Taslak</option>
            </select>
          </div>
        </div>
        <div class="field" style="grid-column:1/-1;"><label>Cevap *</label><textarea id="fqAnswer" class="textarea" required style="min-height:110px;" placeholder="Açık, net ve doğrulanabilir yanıt...">${esc(editing?.answer || "")}</textarea></div>
        <div class="field" style="grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;">
          ${editing ? `<button type="button" id="faqCancelBtn" class="btn btn-outline">İptal</button>` : ""}
          <button type="submit" class="btn btn-primary">${editing ? "Güncelle" : "Soruyu Kaydet"}</button>
        </div>
      </form>
    </div>

    <div class="card table-wrap">
      <table>
        <thead><tr><th>Sıra</th><th>Soru</th><th>Kategori</th><th>Durum</th><th>İşlem</th></tr></thead>
        <tbody>${cmsFaqs.map((f) => `<tr>
          <td><strong>${Number(f.order || 99)}</strong></td>
          <td><strong>${esc(f.question)}</strong><div style="font-size:12px;color:#334155;margin-top:3px;">${esc(String(f.answer || "").slice(0, 120))}${String(f.answer || "").length > 120 ? "..." : ""}</div></td>
          <td>${esc(f.category || "Genel")}</td>
          <td><span class="pill ${f.status === "published" ? "pill-won" : "pill-muted"}">${f.status === "published" ? "Yayında" : "Taslak"}</span></td>
          <td style="display:flex;gap:6px;">
            <button class="btn btn-outline btn-sm" data-editfaq="${esc(f.id)}">Düzenle</button>
            <button class="btn btn-outline btn-sm" data-togfaq="${esc(f.id)}">${f.status === "published" ? "Gizle" : "Yayınla"}</button>
            <button class="btn btn-danger btn-sm" data-delfaq="${esc(f.id)}">Sil</button>
          </td>
        </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Henüz panelden eklenmiş SSS yok (mevcut 8 statik soru sitede yayındadır).</td></tr>`}</tbody>
      </table>
    </div>
  `;

  document.getElementById("faqNewBtn")?.addEventListener("click", () => { editingFaqId = ""; renderFaqs(el); });
  document.getElementById("faqCancelBtn")?.addEventListener("click", () => { editingFaqId = ""; renderFaqs(el); });
  document.getElementById("cmsFaqForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      tenantId: TENANT_ID,
      question: document.getElementById("fqQuestion").value.trim(),
      answer: document.getElementById("fqAnswer").value.trim(),
      category: document.getElementById("fqCat").value.trim() || "Genel",
      order: Number(document.getElementById("fqOrder").value || 1),
      status: document.getElementById("fqStatus").value,
      updatedAt: serverTimestamp(),
    };
    if (!payload.question || !payload.answer) return;
    try {
      if (editingFaqId) {
        await setDoc(doc(db, "faqs", editingFaqId), payload, { merge: true });
        toast("SSS sorusu güncellendi.");
      } else {
        await addDoc(collection(db, "faqs"), { ...payload, createdAt: serverTimestamp() });
        toast("SSS sorusu eklendi.");
      }
      editingFaqId = "";
      await reloadCmsCollection("faqs");
    } catch (err) { toast(err?.message || "SSS kaydedilemedi.", true); }
  });
  el.querySelectorAll("[data-editfaq]").forEach((b) => b.onclick = () => { editingFaqId = b.dataset.editfaq; renderFaqs(el); window.scrollTo({ top: 0, behavior: "smooth" }); });
  el.querySelectorAll("[data-togfaq]").forEach((b) => b.onclick = async () => {
    const f = cmsFaqs.find((x) => x.id === b.dataset.togfaq);
    if (!f) return;
    try {
      await updateDoc(doc(db, "faqs", f.id), { status: f.status === "published" ? "draft" : "published", updatedAt: serverTimestamp() });
      await reloadCmsCollection("faqs");
      toast("SSS durumu güncellendi.");
    } catch (err) { toast(err?.message || "Durum değiştirilemedi.", true); }
  });
  el.querySelectorAll("[data-delfaq]").forEach((b) => b.onclick = async () => {
    if (!confirm("Bu SSS sorusu silinsin mi?")) return;
    try {
      await deleteDoc(doc(db, "faqs", b.dataset.delfaq));
      await reloadCmsCollection("faqs");
      toast("SSS sorusu silindi.");
    } catch (err) { toast(err?.message || "SSS silinemedi.", true); }
  });
}

function renderAuditLogs(el) {
  el.innerHTML = `
    <div class="page-head">
      <div><h1>Sistem Kayıtları (Audit Logs)</h1><p>Posta kasası ve yönetici hesap değişikliklerinin salt-okunur güvenlik günlüğü (${auditLogs.length} kayıt). Parolalar asla kaydedilmez.</p></div>
    </div>
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Tarih</th><th>İşlem</th><th>Hedef</th><th>Yönetici</th><th>Detay</th></tr></thead>
        <tbody>${auditLogs.map((a) => `<tr>
          <td>${fmtDate(a.createdAt)}</td>
          <td><code>${esc(a.action || "-")}</code></td>
          <td>${esc(a.targetId || "-")}</td>
          <td>${esc(a.actorEmail || "-")}</td>
          <td style="font-size:11.5px;color:#334155;">${esc(a.details ? JSON.stringify(a.details).slice(0, 140) : "-")}</td>
        </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Henüz sistem güvenlik kaydı oluşmadı (E-posta kasa/ayar değişiklikleri buraya otomatik yazılır).</td></tr>`}</tbody>
      </table>
    </div>
  `;
}

function renderSettings(el) {
  const creds = Array.isArray(siteContent.credentials) && siteContent.credentials.length === 5
    ? siteContent.credentials
    : DEFAULT_CREDENTIALS.map((c, i) => ({ ...(siteContent.credentials?.[i] || c) }));
  el.innerHTML = `
    <div class="page-head">
      <div><h1>Site İçerik &amp; Marka Ayarları</h1><p>Kaydedilen değişiklikler yeniden deploy gerekmeden tüm canlı sitede anında güncellenir.</p></div>
      <div class="head-actions">
        <button type="button" id="stResetBtn" class="btn btn-outline btn-sm">Varsayılana Dön</button>
        <a href="/" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Canlı Siteyi Aç ↗</a>
      </div>
    </div>
    <form id="brandSettingsForm" style="display:grid;gap:16px;max-width:920px;">
      <div class="card card-pad">
        <h3 style="margin:0 0 12px;">1. Marka &amp; İletişim Bilgileri</h3>
        <div class="form-grid">
          <div class="field"><label>İletişim E-posta</label><input id="stEmail" class="input" value="${esc(brandSettings.email)}" /></div>
          <div class="field"><label>Telefon</label><input id="stPhone" class="input" value="${esc(brandSettings.phone)}" placeholder="0532 514 70 63" /></div>
          <div class="field"><label>WhatsApp Numarası</label><input id="stWa" class="input" value="${esc(brandSettings.whatsapp)}" placeholder="905325147063" /></div>
          <div class="field"><label>Slogan</label><input id="stSlogan" class="input" value="${esc(brandSettings.slogan)}" /></div>
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 12px;">2. Anasayfa Hero &amp; Butonlar</h3>
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1;"><label>Hero Üst Etiket (Eyebrow)</label><input id="stHeroEye" class="input" value="${esc(siteContent.heroEyebrow || "")}" /></div>
          <div class="field" style="grid-column:1/-1;"><label>Hero Ana Başlık</label><input id="stHeroTitle" class="input" value="${esc(siteContent.heroTitle || "")}" /></div>
          <div class="field" style="grid-column:1/-1;"><label>Hero Alt Açıklama</label><textarea id="stHeroLead" class="textarea">${esc(siteContent.heroLead || "")}</textarea></div>
          <div class="field"><label>Birincil Buton Metni</label><input id="stHeroBtn1Lbl" class="input" value="${esc(siteContent.heroPrimaryLabel || DEFAULT_SITE_CONTENT.heroPrimaryLabel)}" /></div>
          <div class="field"><label>Birincil Buton Linki</label><input id="stHeroBtn1Url" class="input" value="${esc(siteContent.heroPrimaryUrl || DEFAULT_SITE_CONTENT.heroPrimaryUrl)}" /></div>
          <div class="field"><label>İkincil Buton Metni</label><input id="stHeroBtn2Lbl" class="input" value="${esc(siteContent.heroSecondaryLabel || DEFAULT_SITE_CONTENT.heroSecondaryLabel)}" /></div>
          <div class="field"><label>İkincil Buton Linki</label><input id="stHeroBtn2Url" class="input" value="${esc(siteContent.heroSecondaryUrl || DEFAULT_SITE_CONTENT.heroSecondaryUrl)}" /></div>
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 12px;">3. 5'li Yetkinlik Kartları</h3>
        <div style="display:grid;gap:10px;">
          ${creds.map((c, i) => `<div class="form-grid" style="grid-template-columns:180px 1fr;">
            <input id="stCredLbl${i}" class="input" value="${esc(c.label || "")}" placeholder="Etiket ${i + 1}" />
            <input id="stCredTxt${i}" class="input" value="${esc(c.text || "")}" placeholder="Açıklama ${i + 1}" />
          </div>`).join("")}
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 12px;">4. Biyografi, CTA Bandı &amp; Footer Adresleri</h3>
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1;"><label>Anasayfa Biyografi Başlığı</label><input id="stBioH2" class="input" value="${esc(siteContent.bioHeading || DEFAULT_SITE_CONTENT.bioHeading)}" /></div>
          <div class="field" style="grid-column:1/-1;"><label>Biyografi 1. Paragraf</label><textarea id="stBioSum" class="textarea">${esc(siteContent.bioSummary || "")}</textarea></div>
          <div class="field" style="grid-column:1/-1;"><label>Biyografi 2. Paragraf</label><textarea id="stBioP2" class="textarea" style="min-height:66px;">${esc(siteContent.bioParagraph2 || DEFAULT_SITE_CONTENT.bioParagraph2)}</textarea></div>
          <div class="field"><label>CTA Bandı Başlığı</label><input id="stCtaTitle" class="input" value="${esc(siteContent.ctaBandTitle || DEFAULT_SITE_CONTENT.ctaBandTitle)}" /></div>
          <div class="field"><label>CTA Bandı Açıklama</label><input id="stCtaText" class="input" value="${esc(siteContent.ctaBandText || DEFAULT_SITE_CONTENT.ctaBandText)}" /></div>
          <div class="field"><label>CTA Buton Metni</label><input id="stCtaLbl" class="input" value="${esc(siteContent.ctaBandBtnLabel || DEFAULT_SITE_CONTENT.ctaBandBtnLabel)}" /></div>
          <div class="field"><label>CTA Buton Linki</label><input id="stCtaUrl" class="input" value="${esc(siteContent.ctaBandBtnUrl || DEFAULT_SITE_CONTENT.ctaBandBtnUrl)}" /></div>
          <div class="field" style="grid-column:1/-1;"><label>Footer Kısa Açıklama</label><input id="stFootSum" class="input" value="${esc(siteContent.footerSummary || "")}" /></div>
          <div class="field"><label>Adana Adres</label><input id="stAddrAdana" class="input" value="${esc(siteContent.addressAdana || DEFAULT_SITE_CONTENT.addressAdana)}" /></div>
          <div class="field"><label>İstanbul Adres</label><input id="stAddrIst" class="input" value="${esc(siteContent.addressIstanbul || DEFAULT_SITE_CONTENT.addressIstanbul)}" /></div>
        </div>
      </div>

      <div class="card card-pad">
        <h3 style="margin:0 0 12px;">5. Duyuru Bandı &amp; Bölüm Görünürlüğü</h3>
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:16px;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="stAnnOn" type="checkbox" ${siteContent.announcementEnabled ? "checked" : ""} /> Üst Duyuru Bandı</label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="stShowCred" type="checkbox" ${siteContent.showCredBar !== false ? "checked" : ""} /> Yetkinlik Şeridi</label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="stShowForm" type="checkbox" ${siteContent.showHomeForm !== false ? "checked" : ""} /> Anasayfa İletişim Formu</label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="stShowCta" type="checkbox" ${siteContent.showCtaBand !== false ? "checked" : ""} /> Alt CTA Bandı</label>
          </div>
          <div class="field"><label>Duyuru Metni</label><input id="stAnn" class="input" value="${esc(brandSettings.announcement || "")}" placeholder="İsteğe bağlı duyuru..." /></div>
          <div class="field"><label>Duyuru Bağlantısı (opsiyonel)</label><input id="stAnnLink" class="input" value="${esc(siteContent.announcementLink || "/iletisim")}" placeholder="/iletisim" /></div>
        </div>
      </div>

      <div><button type="submit" class="btn btn-primary" style="min-height:44px;padding:0 24px;">Tüm Site İçeriğini Kaydet &amp; Canlıda Yayınla</button></div>
    </form>
  `;
  document.getElementById("stResetBtn")?.addEventListener("click", () => {
    if (!confirm("Form alanları varsayılan metinlerle doldurulsun mu? (Kaydedene kadar canlı site değişmez)")) return;
    siteContent = { ...DEFAULT_SITE_CONTENT, credentials: DEFAULT_CREDENTIALS.map((c) => ({ ...c })) };
    brandSettings = { ...brandSettings, slogan: "Her An Hazır, Her Durumda Güvende!", email: "info@onurozbay.com.tr", phone: "0532 514 70 63", whatsapp: "905325147063", announcement: "" };
    renderSettings(el);
    toast("Varsayılan metinler forma yüklendi. Uygulamak için Kaydet'e basın.");
  });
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
    const credentials = [0, 1, 2, 3, 4].map((i) => ({
      label: document.getElementById(`stCredLbl${i}`).value.trim(),
      text: document.getElementById(`stCredTxt${i}`).value.trim(),
    }));
    siteContent = {
      tenantId: TENANT_ID,
      heroEyebrow: document.getElementById("stHeroEye").value.trim(),
      heroTitle: document.getElementById("stHeroTitle").value.trim(),
      heroLead: document.getElementById("stHeroLead").value.trim(),
      heroPrimaryLabel: document.getElementById("stHeroBtn1Lbl").value.trim(),
      heroPrimaryUrl: document.getElementById("stHeroBtn1Url").value.trim(),
      heroSecondaryLabel: document.getElementById("stHeroBtn2Lbl").value.trim(),
      heroSecondaryUrl: document.getElementById("stHeroBtn2Url").value.trim(),
      bioHeading: document.getElementById("stBioH2").value.trim(),
      bioSummary: document.getElementById("stBioSum").value.trim(),
      bioParagraph2: document.getElementById("stBioP2").value.trim(),
      ctaBandTitle: document.getElementById("stCtaTitle").value.trim(),
      ctaBandText: document.getElementById("stCtaText").value.trim(),
      ctaBandBtnLabel: document.getElementById("stCtaLbl").value.trim(),
      ctaBandBtnUrl: document.getElementById("stCtaUrl").value.trim(),
      footerSummary: document.getElementById("stFootSum").value.trim(),
      addressAdana: document.getElementById("stAddrAdana").value.trim(),
      addressIstanbul: document.getElementById("stAddrIst").value.trim(),
      announcementEnabled: document.getElementById("stAnnOn").checked,
      showCredBar: document.getElementById("stShowCred").checked,
      showHomeForm: document.getElementById("stShowForm").checked,
      showCtaBand: document.getElementById("stShowCta").checked,
      announcement: document.getElementById("stAnn").value.trim(),
      announcementLink: document.getElementById("stAnnLink").value.trim(),
      credentials,
      phone: brandSettings.phone,
      email: brandSettings.email,
      whatsapp: brandSettings.whatsapp,
      updatedAt: serverTimestamp(),
    };
    try {
      await Promise.all([
        setDoc(doc(db, "settings", "brand"), brandSettings, { merge: true }),
        setDoc(doc(db, "settings", "onurozbay_site"), siteContent, { merge: true }),
      ]);
      await syncPublicCmsBundle();
      toast("Tüm site içeriği ve görünürlük ayarları canlı siteye yansıtıldı.");
    } catch (err) { toast(err?.message || "Ayarlar kaydedilemedi.", true); }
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
    from: brandSettings.email || currentUser?.email || "info@onurozbay.com.tr",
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
  toast("Posta uygulaması açıldı ve kayıt panele işlendi.");
  setView("emails");
});

// Manual Lead & Quick Email Modal wiring
document.getElementById("quickNewEmailBtn")?.addEventListener("click", async () => {
  try {
    const mc = await ensureMailCenter();
    mc.openCompose({});
  } catch {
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
  const submitBtn = e.target.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  try {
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
  } catch (err) {
    toast(err?.message || "Başvuru kaydedilemedi.", true);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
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
  const host = String(window.location.hostname || "");
  if (code === "auth/unauthorized-domain") {
    return `Bu alan adı (${host}) Firebase Authentication yetkili alan adları listesinde ekli değil. Firebase Console → Authentication → Settings → Authorized domains bölümüne "${host}" ekleyin.`;
  }
  if (code === "auth/operation-not-allowed" || raw.includes("PASSWORD_LOGIN_DISABLED")) {
    return "Bu giriş yöntemi Firebase Authentication konsolunda henüz aktif edilmemiş. Lütfen onova-9bf07 projesinde Authentication → Sign-in method bölümünden ilgili sağlayıcıyı etkinleştirin.";
  }
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "E-posta adresi veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.";
  }
  if (code === "auth/too-many-requests") {
    return "Çok fazla başarısız deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.";
  }
  if (code === "auth/popup-closed-by-user") {
    return "Google giriş penceresi kapatıldı. Tekrar deneyebilirsiniz.";
  }
  if (code === "auth/network-request-failed") {
    return "Ağ bağlantısı hatası. İnternet bağlantınızı kontrol edip tekrar deneyin.";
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
  btn.setAttribute("aria-label", show ? "Şifreyi gizle" : "Şifreyi göster");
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
    if (pendingRenderRaf) { cancelAnimationFrame(pendingRenderRaf); pendingRenderRaf = 0; }
    submissions = [];
    emailLogs = [];
    selectedSubIds.clear();
    selectedSubId = null;
    auditLogs = [];
    auditLoaded = false;
    const avReset = document.getElementById("tbAvatar");
    if (avReset) { avReset.style.display = "none"; avReset.src = ""; }
    mailCenter?.dispose();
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
    const tokenRes = await user.getIdTokenResult(false);
    claimRole = String(tokenRes?.claims?.onurozbayRole || "");
    altClaimRole = String(tokenRes?.claims?.onovaAkademiRole || "");
    if (!claimRole && !altClaimRole && !SUPER_ADMIN_EMAILS.has(email) && !ADMIN_EMAILS.has(email)) {
      const freshRes = await user.getIdTokenResult(true);
      claimRole = String(freshRes?.claims?.onurozbayRole || "");
      altClaimRole = String(freshRes?.claims?.onovaAkademiRole || "");
    }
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
  scheduleRender();
});

// Topbar quick actions & Global Search (Ctrl+K)
document.getElementById("quickNewPostBtn")?.addEventListener("click", () => {
  editingPostId = "";
  setView("posts");
});

function openGlobalSearch() {
  const existing = document.getElementById("dashGlobalSearch");
  if (existing) { existing.remove(); return; }
  const items = [
    { label: "Genel Bakış", sub: "Sayfa", go: () => setView("overview") },
    { label: "Gelen Kutusu & Form Mesajları", sub: `${submissions.filter((s) => !s.isArchived && !s.isRead).length} okunmamış`, go: () => setView("inbox") },
    { label: "E-posta Merkezi", sub: "onurozbay.com.tr & onovaakademi.com.tr", go: () => setView("emails") },
    { label: "Yeni Yazı / Blog Ekle (CMS)", sub: "İçerik", go: () => { editingPostId = ""; setView("posts"); } },
    { label: "Kitap & Yayın Yönetimi", sub: "İçerik", go: () => setView("books") },
    { label: "SSS Yönetimi (Canlı Site)", sub: `${cmsFaqs.length} soru`, go: () => { editingFaqId = ""; setView("faqs"); } },
    { label: "Sistem Kayıtları (Audit Logs)", sub: `${auditLogs.length} kayıt`, go: () => setView("audit") },
    { label: "SEO & GEO Merkezi (Canlı Kontrol)", sub: "Araç", go: () => setView("seo") },
    { label: "Site İçerik & Marka Ayarları", sub: "Canlı CMS", go: () => setView("settings") },
    ...submissions.slice(0, 40).map((s) => ({
      label: `Başvuru: ${s.fullName || "-"} (${s.referenceNumber || "-"})`,
      sub: s.courseTitle || s.email || "",
      go: () => setView("inbox", { selectedSubId: s.id }),
    })),
    ...cmsPosts.map((p) => ({
      label: `Yazı: ${p.title}`,
      sub: p.status === "published" ? "Yayında" : "Taslak",
      go: () => { editingPostId = p.id; setView("posts"); },
    })),
    ...cmsBooks.map((b) => ({
      label: `Kitap: ${b.title}`,
      sub: b.status === "published" ? "Yayında" : "Taslak",
      go: () => { editingBookId = b.id; setView("books"); },
    })),
    ...cmsFaqs.map((f) => ({
      label: `SSS: ${f.question}`,
      sub: f.status === "published" ? "Yayında" : "Taslak",
      go: () => { editingFaqId = f.id; setView("faqs"); },
    })),
    ...customCourses.map((c) => ({
      label: `Hizmet: ${c.title}`,
      sub: c.status === "published" ? "Yayında" : "Hazırlık",
      go: () => { editingCourseId = c.id; setView("courses"); },
    })),
  ];
  const ov = document.createElement("div");
  ov.id = "dashGlobalSearch";
  ov.className = "modal-bg open";
  ov.innerHTML = `<div class="modal-box" style="max-width:540px;padding:14px;">
    <input id="dashGsInput" class="input" placeholder="Başvuru, yazı, kitap veya modül ara... (Esc kapat)" autofocus />
    <div id="dashGsList" style="margin-top:10px;max-height:54dvh;overflow-y:auto;display:grid;gap:4px;"></div>
  </div>`;
  const listEl = ov.querySelector("#dashGsList");
  const draw = (q = "") => {
    const low = q.toLocaleLowerCase("tr-TR");
    const matched = items.filter((it) => `${it.label} ${it.sub}`.toLocaleLowerCase("tr-TR").includes(low)).slice(0, 20);
    listEl.innerHTML = matched.map((it, i) => `<button type="button" data-gsi="${i}" class="btn btn-outline" style="justify-content:space-between;width:100%;font-weight:500;"><span>${esc(it.label)}</span><span style="font-size:11px;color:#334155;">${esc(it.sub)}</span></button>`).join("") || `<div class="empty-state">Sonuç bulunamadı.</div>`;
    listEl.querySelectorAll("[data-gsi]").forEach((b) => b.onclick = () => { const it = matched[Number(b.dataset.gsi)]; ov.remove(); it?.go(); });
  };
  draw();
  ov.querySelector("#dashGsInput").addEventListener("input", (e) => draw(e.target.value));
  ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
  document.body.appendChild(ov);
  setTimeout(() => ov.querySelector("#dashGsInput")?.focus(), 20);
}

document.getElementById("globalSearchBtn")?.addEventListener("click", openGlobalSearch);
document.addEventListener("keydown", (e) => {
  if (activeView === "emails") return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && currentUser) {
    e.preventDefault();
    openGlobalSearch();
  } else if (e.key === "Escape") {
    document.getElementById("dashGlobalSearch")?.remove();
    document.getElementById("newLeadModal")?.classList.remove("open");
    document.getElementById("emailComposeModal")?.classList.remove("open");
  }
});
