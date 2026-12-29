import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const TENANT_ID = "onurozbay";
const SUBMIT_TIMEOUT_MS = 15000;
const SUBMIT_COOLDOWN_MS = 15000;
const LAST_SUBMIT_KEY = "oz_last_lead_ts";

const app = getApps().length ? getApp() : initializeApp({
  apiKey: "AIzaSyC6YUuYyNk1g0WBycFXoM-RItwGHcQnh24",
  authDomain: "onova-9bf07.firebaseapp.com",
  projectId: "onova-9bf07",
  appId: "1:60470053748:web:53005fe91d3ba27d0a7a21",
  storageBucket: "onova-9bf07.firebasestorage.app",
  messagingSenderId: "60470053748",
});

const db = getFirestore(app);

function generateRefCode() {
  const d = new Date();
  return "OZB-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("İstek zaman aşımına uğradı.");
      err.code = "deadline-exceeded";
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

window.ozSubmitLead = async function (payload) {
  const honeypot = String(payload.website || "").trim();
  if (honeypot) {
    return { ok: true, referenceNumber: generateRefCode() };
  }

  const now = Date.now();
  try {
    const last = Number(window.sessionStorage.getItem(LAST_SUBMIT_KEY) || 0);
    if (last && now - last < SUBMIT_COOLDOWN_MS) {
      return {
        ok: false,
        code: "rate-limit",
        error: "Lütfen yeni bir talep göndermeden önce birkaç saniye bekleyin.",
      };
    }
  } catch {}

  const fullName = String(payload.fullName || "").trim().slice(0, 140);
  const phone = String(payload.phone || "").trim().slice(0, 40);
  const email = String(payload.email || "").trim().slice(0, 160);
  const courseTitle = String(payload.courseTitle || "").trim().slice(0, 160);
  const message = String(payload.message || "").trim().slice(0, 5000);
  const kvkkConsent = payload.kvkkConsent === true;

  if (fullName.length < 2) return { ok: false, code: "validation", error: "Lütfen ad ve soyadınızı girin." };
  if (phone.length < 7) return { ok: false, code: "validation", error: "Lütfen geçerli bir telefon numarası girin." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, code: "validation", error: "Lütfen geçerli bir e-posta adresi girin." };
  if (!kvkkConsent) return { ok: false, code: "validation", error: "Devam etmek için KVKK onayını işaretleyin." };

  const referenceNumber = generateRefCode();
  try {
    await withTimeout(
      addDoc(collection(db, "form_submissions"), {
        tenantId: TENANT_ID,
        referenceNumber,
        fullName,
        phone,
        email,
        city: "",
        courseTitle,
        message,
        formType: "contact",
        priority: "normal",
        kvkkConsent: true,
        status: "new",
        isRead: false,
        isArchived: false,
        pageUrl: String(window.location.href || "").slice(0, 500),
        referrer: String(document.referrer || "").slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      SUBMIT_TIMEOUT_MS
    );
    try {
      window.sessionStorage.setItem(LAST_SUBMIT_KEY, String(now));
    } catch {}
    return { ok: true, referenceNumber };
  } catch (err) {
    const code = String(err?.code || "unknown");
    if (code === "permission-denied") {
      return {
        ok: false,
        code,
        error: "Başvuru kayıt izni şu an reddedildi. Lütfen bilgilerinizi kontrol edin veya info@onurozbay.com.tr adresinden bize ulaşın.",
      };
    }
    if (code === "unavailable" || code === "deadline-exceeded" || code === "failed-precondition" || /network|offline|fetch/i.test(String(err?.message || ""))) {
      return {
        ok: false,
        code: "network",
        error: "Bağlantı sorunu nedeniyle talebiniz kaydedilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.",
      };
    }
    return {
      ok: false,
      code,
      error: "Talebiniz kaydedilirken beklenmeyen bir hata oluştu. Lütfen tekrar deneyin veya 0532 514 70 63 numarasından bize ulaşın.",
    };
  }
};
