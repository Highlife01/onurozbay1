import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const TENANT_ID = "onurozbay";
const CACHE_KEY = "oz_cms_bundle_v1";
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes: 0 Firestore reads on repeat page views

const app = getApps().length ? getApp() : initializeApp({
  apiKey: "AIzaSyC6YUuYyNk1g0WBycFXoM-RItwGHcQnh24",
  authDomain: "onova-9bf07.firebaseapp.com",
  projectId: "onova-9bf07",
  appId: "1:60470053748:web:53005fe91d3ba27d0a7a21",
  storageBucket: "onova-9bf07.firebasestorage.app",
  messagingSenderId: "60470053748",
});
const db = getFirestore(app);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function safeUrl(u, fallback = "") {
  const s = String(u || "").trim();
  if (!s) return fallback;
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (/^https:\/\//i.test(s)) return s;
  return fallback;
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.ts || Date.now() - Number(parsed.ts) > CACHE_TTL_MS) return null;
    return parsed.data || null;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota/private mode errors
  }
}

function applySiteSettings(data) {
  if (!data) return;

  if (data.announcement && data.announcementEnabled !== false) {
    let bar = document.getElementById("oz-announcement-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "oz-announcement-bar";
      bar.style.cssText = "background:#DBEAFE;border-bottom:1.5px solid #1E40AF;color:#1E3A8A;text-align:center;padding:9px 16px;font-size:14px;font-weight:600;";
      document.body.prepend(bar);
    }
    const safeLink = safeUrl(data.announcementLink);
    if (safeLink) {
      bar.innerHTML = `<a href="${esc(safeLink)}" style="color:#1E3A8A;font-weight:700;text-decoration:underline;">${esc(data.announcement)}</a>`;
    } else {
      bar.textContent = String(data.announcement);
    }
  } else {
    document.getElementById("oz-announcement-bar")?.remove();
  }

  const path = window.location.pathname;
  if (path === "/" || path === "/index.html") {
    const eb = document.querySelector(".hero .eyebrow");
    const h1 = document.querySelector(".hero h1");
    const lead = document.querySelector(".hero-lead");
    if (eb && data.heroEyebrow) eb.textContent = data.heroEyebrow;
    if (h1 && data.heroTitle) {
      const ht = String(data.heroTitle).trim();
      if (/güvende\.$/i.test(ht)) {
        const prefix = ht.slice(0, ht.length - "güvende.".length);
        const accent = ht.slice(ht.length - "güvende.".length);
        h1.innerHTML = `${esc(prefix)}<em>${esc(accent)}</em>`;
      } else {
        h1.textContent = ht;
      }
    }
    if (lead && data.heroLead) lead.textContent = data.heroLead;

    const primaryBtn = document.querySelector(".hero-actions .btn-copper");
    if (primaryBtn) {
      if (data.heroPrimaryLabel) primaryBtn.textContent = data.heroPrimaryLabel;
      const pUrl = safeUrl(data.heroPrimaryUrl);
      if (pUrl) primaryBtn.setAttribute("href", pUrl);
    }
    const secondaryBtn = document.querySelector(".hero-actions .btn-ghost");
    if (secondaryBtn) {
      if (data.heroSecondaryLabel) secondaryBtn.textContent = data.heroSecondaryLabel;
      const sUrl = safeUrl(data.heroSecondaryUrl);
      if (sUrl) secondaryBtn.setAttribute("href", sUrl);
    }

    const credBar = document.querySelector(".cred-bar");
    if (credBar) {
      credBar.hidden = data.showCredBar === false;
      if (Array.isArray(data.credentials) && data.credentials.length) {
        const wrap = credBar.querySelector(".wrap");
        const valid = data.credentials.filter((c) => c && (c.label || c.text));
        if (wrap && valid.length) {
          wrap.innerHTML = valid.map((c) => `<p><strong>${esc(c.label || "")}</strong>${esc(c.text || "")}</p>`).join("");
        }
      }
    }

    const bioH2 = document.querySelector("[data-cms-bio-heading]");
    if (bioH2 && data.bioHeading) bioH2.textContent = data.bioHeading;
    const bioLead = document.querySelector("[data-cms-bio-summary]");
    if (bioLead && data.bioSummary) bioLead.textContent = data.bioSummary;
    const bioP2 = document.querySelector("[data-cms-bio-p2]");
    if (bioP2 && data.bioParagraph2) bioP2.textContent = data.bioParagraph2;

    const homeForm = document.getElementById("hizli-iletisim");
    if (homeForm) homeForm.hidden = data.showHomeForm === false;

    const ctaBand = document.querySelector(".cta-band");
    if (ctaBand) {
      ctaBand.hidden = data.showCtaBand === false;
      const ctH2 = ctaBand.querySelector("h2");
      const ctP = ctaBand.querySelector("p");
      const ctBtn = ctaBand.querySelector(".btn-copper");
      if (ctH2 && data.ctaBandTitle) ctH2.textContent = data.ctaBandTitle;
      if (ctP && data.ctaBandText) ctP.textContent = data.ctaBandText;
      if (ctBtn) {
        if (data.ctaBandBtnLabel) ctBtn.textContent = data.ctaBandBtnLabel;
        const cUrl = safeUrl(data.ctaBandBtnUrl);
        if (cUrl) ctBtn.setAttribute("href", cUrl);
      }
    }
  }

  if (data.phone) {
    const digits = String(data.phone).replace(/\D/g, "");
    if (digits.length >= 7) {
      const telHref = digits.startsWith("90") ? `+${digits}` : (digits.startsWith("0") ? `+9${digits}` : `+90${digits}`);
      document.querySelectorAll('a[href^="tel:"]').forEach((a) => {
        a.href = `tel:${telHref}`;
        if (!a.classList.contains("mobile-call")) a.textContent = data.phone;
      });
    }
  }
  if (data.whatsapp) {
    const waDigits = String(data.whatsapp).replace(/\D/g, "");
    if (waDigits.length >= 10) {
      document.querySelectorAll('a[href^="https://wa.me/"]').forEach((a) => {
        a.href = `https://wa.me/${waDigits}`;
      });
    }
  }
  if (data.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email).trim())) {
    const cleanMail = String(data.email).trim();
    document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
      a.href = `mailto:${cleanMail}`;
      a.textContent = cleanMail;
    });
  }
  if (data.footerSummary) {
    const fs = document.querySelector(".site-footer .footer-grid p");
    if (fs) fs.textContent = data.footerSummary;
  }
  if (data.addressAdana || data.addressIstanbul) {
    const footerCols = document.querySelectorAll(".site-footer .footer-grid > div");
    const addrCol = footerCols[3];
    const addrP = addrCol?.querySelector("p");
    if (addrP) {
      const lines = [];
      if (data.addressAdana) lines.push(`<strong>Adana:</strong> ${esc(data.addressAdana)}`);
      if (data.addressIstanbul) lines.push(`<strong>İstanbul:</strong> ${esc(data.addressIstanbul)}`);
      if (lines.length) addrP.innerHTML = lines.join("<br>");
    }
  }
}

function applyBundle(bundle) {
  if (!bundle) return;
  const merged = { ...(bundle.brand || {}), ...(bundle.site || {}) };
  if (Object.keys(merged).length) applySiteSettings(merged);

  const posts = Array.isArray(bundle.posts) ? bundle.posts : [];
  const dynamicPostsEl = document.querySelector("[data-cms-posts]");
  const homePostsEl = document.querySelector("[data-cms-home-posts]");
  if (posts.length && dynamicPostsEl) {
    dynamicPostsEl.innerHTML = posts.map((p) => `
      <a class="service-row" href="/yazi?slug=${encodeURIComponent(p.slug || p.id)}">
        <span class="num">YENİ</span>
        <div><h3>${esc(p.title)}</h3><p>${esc(p.summary || "")}</p></div>
        <span class="arrow">→</span>
      </a>`).join("");
    dynamicPostsEl.hidden = false;
  }
  if (posts.length && homePostsEl) {
    homePostsEl.innerHTML = posts.slice(0, 3).map((p) => `
      <a class="related-card" href="/yazi?slug=${encodeURIComponent(p.slug || p.id)}">
        <span class="meta">${esc(p.publishedAt || "Yeni Yazı")}</span>
        <strong>${esc(p.title)}</strong>
        <span>${esc(p.summary || "")}</span>
      </a>`).join("");
    homePostsEl.hidden = false;
  }

  const services = Array.isArray(bundle.courses) ? bundle.courses : [];
  const dynamicServicesEl = document.querySelector("[data-cms-services]");
  if (services.length && dynamicServicesEl) {
    dynamicServicesEl.innerHTML = services.map((s, idx) => {
      const href = safeUrl(s.targetUrl, "/iletisim");
      return `<a class="service-row" href="${esc(href)}">
        <span class="num">${String(idx + 8).padStart(2, "0")}</span>
        <div><h3>${esc(s.title)}</h3><p>${esc(s.summary || s.category || "Kurumsal danışmanlık hizmeti")}</p></div>
        <span class="arrow">→</span>
      </a>`;
    }).join("");
    dynamicServicesEl.hidden = false;
  }

  const faqs = Array.isArray(bundle.faqs) ? bundle.faqs : [];
  const homeFaqsEl = document.querySelector("[data-cms-home-faqs]");
  const allFaqsEl = document.querySelector("[data-cms-faqs]");
  if (faqs.length && homeFaqsEl) {
    homeFaqsEl.innerHTML = faqs.slice(0, 6).map((f) => `<details><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join("");
    homeFaqsEl.hidden = false;
  }
  if (faqs.length && allFaqsEl) {
    allFaqsEl.innerHTML = `<p class="kicker">Güncel Sorular</p><div class="faq">${faqs.map((f) => `<details open><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join("")}</div>`;
    allFaqsEl.hidden = false;
  }

  const books = Array.isArray(bundle.books) ? bundle.books : [];
  const dynamicBooksEl = document.querySelector("[data-cms-books]");
  if (books.length && dynamicBooksEl) {
    dynamicBooksEl.innerHTML = books.map((b) => {
      const pdfHref = safeUrl(b.pdfUrl);
      const imgSrc = safeUrl(b.image, "/assets/img/kitap-afet-yonetim-rehberi.jpg");
      return `<a class="book book-link" href="${esc(pdfHref || "/iletisim")}" ${pdfHref ? 'target="_blank" rel="noopener"' : ""}>
        <img src="${esc(imgSrc)}" alt="${esc(b.title)}" width="900" height="1600" loading="lazy">
        <p>${esc(b.title)}</p>
      </a>`;
    }).join("");
    dynamicBooksEl.hidden = false;
  }

  // Dynamic single-article reader (/yazi?slug=...) reads from the single cached bundle!
  const readerEl = document.querySelector("[data-cms-post-reader]");
  if (readerEl) {
    const slug = new URLSearchParams(window.location.search).get("slug") || "";
    const p = slug ? posts.find((x) => (x.slug || x.id) === slug) : null;
    if (!p) {
      readerEl.innerHTML = `<p class="kicker">404</p><h1>Yazı bulunamadı veya henüz yayınlanmadı.</h1><p><a class="btn btn-line" href="/yazilar">Tüm yazılara dön</a></p>`;
      return;
    }
    document.title = `${p.title} | Doç. Dr. Onur Özbay`;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && p.summary) descMeta.setAttribute("content", p.summary);
    const bodyParagraphs = String(p.content || "")
      .split(/\n{2,}/)
      .map((blk) => blk.trim())
      .filter(Boolean)
      .map((blk) => {
        if (blk.startsWith("## ")) return `<h2>${esc(blk.slice(3))}</h2>`;
        if (blk.startsWith("### ")) return `<h3>${esc(blk.slice(4))}</h3>`;
        if (blk.startsWith("- ")) return `<ul class="list">${blk.split(/\n/).map((li) => `<li>${esc(li.replace(/^-\s*/, ""))}</li>`).join("")}</ul>`;
        return `<p>${esc(blk).replace(/\n/g, "<br>")}</p>`;
      })
      .join("\n");
    const coverSrc = safeUrl(p.coverImage);
    readerEl.innerHTML = `
      <nav class="breadcrumb" aria-label="Sayfa yolu"><a href="/">Anasayfa</a><span class="sep">/</span><a href="/yazilar">Yazılar</a><span class="sep">/</span><span aria-current="page">${esc(p.title)}</span></nav>
      <p class="kicker">${esc(p.category || "Yazı")} · ${esc(p.publishedAt || "")}</p>
      <h1>${esc(p.title)}</h1>
      ${p.summary ? `<p style="font-size:19px;color:var(--ink-2);font-weight:500;">${esc(p.summary)}</p>` : ""}
      ${coverSrc ? `<img src="${esc(coverSrc)}" alt="${esc(p.title)}" style="width:100%;max-height:420px;object-fit:cover;border-radius:18px;margin:20px 0;border:1px solid var(--border);">` : ""}
      ${bodyParagraphs}
      <p style="margin-top:32px;"><a class="btn btn-line" href="/yazilar">← Tüm yazılar</a> <a class="btn btn-copper" href="/iletisim">İletişime geçin</a></p>`;
  }
}

async function hydrateSite() {
  // 1) Serve immediately from 10-min local cache (0 Firestore reads!)
  const cached = readCache();
  if (cached) {
    applyBundle(cached);
    return;
  }

  // 2) Single Firestore document read for the ENTIRE public site + all CMS collections
  try {
    const bundleSnap = await getDoc(doc(db, "settings", "onurozbay_public_bundle"));
    if (bundleSnap.exists()) {
      const data = bundleSnap.data();
      writeCache(data);
      applyBundle(data);
      return;
    }

    // 3) Legacy fallback only if bundle doc has not been generated yet (2 reads max, 0 collection scans)
    const [siteSnap, brandSnap] = await Promise.all([
      getDoc(doc(db, "settings", "onurozbay_site")),
      getDoc(doc(db, "settings", "brand")),
    ]);
    const fallback = {
      tenantId: TENANT_ID,
      brand: brandSnap.exists() ? brandSnap.data() : {},
      site: siteSnap.exists() ? siteSnap.data() : {},
      posts: [],
      books: [],
      faqs: [],
      courses: [],
    };
    writeCache(fallback);
    applyBundle(fallback);
  } catch {
    // Keep static HTML intact on offline/read error
  }
}

hydrateSite();
