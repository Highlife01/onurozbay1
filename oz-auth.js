import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const TENANT_ID = "onurozbay";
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

window.ozSubmitLead = async function (payload) {
  const honeypot = String(payload.website || "").trim();
  if (honeypot) {
    return { ok: true, referenceNumber: generateRefCode() };
  }

  const now = Date.now();
  try {
    const last = Number(window.sessionStorage.getItem(LAST_SUBMIT_KEY) || 0);
    if (last && now - last < SUBMIT_COOLDOWN_MS) {
      return { ok: false, error: "Lütfen yeni bir talep göndermeden önce birkaç saniye bekleyin." };
    }
  } catch {}

  const fullName = String(payload.fullName || "").trim();
  const phone = String(payload.phone || "").trim();
  const email = String(payload.email || "").trim();
  const courseTitle = String(payload.courseTitle || "").trim();
  const message = String(payload.message || "").trim();
  const kvkkConsent = payload.kvkkConsent === true;

  if (fullName.length < 2 || fullName.length > 140) {
    return { ok: false, error: "Lütfen ad ve soyadınızı girin (2–140 karakter)." };
  }
  const phoneDigits = phone.replace(/\D/g, "");
  if (phone.length < 7 || phone.length > 32 || phoneDigits.length < 7) {
    return { ok: false, error: "Lütfen geçerli bir telefon numarası girin." };
  }
  if (email && (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return { ok: false, error: "Lütfen geçerli bir e-posta adresi girin." };
  }
  if (message.length > 4000) {
    return { ok: false, error: "Mesajınız en fazla 4000 karakter olabilir." };
  }
  if (!kvkkConsent) {
    return { ok: false, error: "Devam etmek için KVKK onayını işaretleyin." };
  }

  const referenceNumber = generateRefCode();
  await addDoc(collection(db, "form_submissions"), {
    tenantId: TENANT_ID,
    referenceNumber,
    fullName,
    phone,
    email,
    city: "",
    courseTitle: courseTitle.slice(0, 140),
    message,
    formType: "contact",
    priority: "normal",
    kvkkConsent: true,
    status: "new",
    isRead: false,
    isArchived: false,
    pageUrl: window.location.href,
    referrer: document.referrer || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    window.sessionStorage.setItem(LAST_SUBMIT_KEY, String(now));
  } catch {}
  return { ok: true, referenceNumber };
};
