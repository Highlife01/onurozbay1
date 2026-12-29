const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");
const prefersReducedMotion =
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}

// Header scroll elevation, progress bar & bulletproof scroll-reveal
const revealSelector = [
  ".cred-bar p",
  ".service-row",
  ".book",
  ".pub-card",
  ".journal-main",
  ".journal-item",
  ".faq details",
  ".card",
  ".panel",
  ".related-card",
  ".chips > *",
  ".section-head",
  ".quote",
  ".cta-band .wrap",
  ".bio-aside > *",
].join(",");

const revealTargets = Array.from(document.querySelectorAll(revealSelector)).filter(
  (el) => !el.closest(".site-header, .site-footer, .page-hero, .hero")
);

const finalizeReveal = (el) => {
  el.classList.remove("oz-reveal", "is-inview");
  el.style.removeProperty("--oz-delay");
};

const triggerReveal = (el) => {
  if (!el.classList.contains("oz-reveal") || el.classList.contains("is-inview")) return;
  el.classList.add("is-inview");
  el.addEventListener("animationend", () => finalizeReveal(el), { once: true });
  window.setTimeout(() => finalizeReveal(el), 950);
};

let sweepReveal = () => {};

if (revealTargets.length && !prefersReducedMotion && "IntersectionObserver" in window) {
  const siblingCount = new WeakMap();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        triggerReveal(entry.target);
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px 80px 0px", threshold: 0.01 }
  );

  revealTargets.forEach((el) => {
    const parent = el.parentElement;
    const idx = parent ? siblingCount.get(parent) || 0 : 0;
    if (parent) siblingCount.set(parent, idx + 1);
    const staggerStep = Math.min(idx % 6, 5);
    el.style.setProperty("--oz-delay", `${staggerStep * 50}ms`);
    el.classList.add("oz-reveal");
    observer.observe(el);
  });

  sweepReveal = () => {
    const viewBottom = (window.innerHeight || 900) + 80;
    revealTargets.forEach((el) => {
      if (!el.classList.contains("oz-reveal") || el.classList.contains("is-inview")) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < viewBottom) {
        triggerReveal(el);
        observer.unobserve(el);
      }
    });
  };

  sweepReveal();
  window.addEventListener("load", sweepReveal, { passive: true });
  window.addEventListener("scrollend", sweepReveal, { passive: true });
}

const siteHeader = document.querySelector(".site-header");
if (siteHeader) {
  const progressBar = document.createElement("span");
  progressBar.className = "scroll-progress";
  progressBar.setAttribute("aria-hidden", "true");
  siteHeader.appendChild(progressBar);

  let rafPending = false;
  let trailTimer = null;
  const syncScrollUI = () => {
    rafPending = false;
    const y = window.scrollY || window.pageYOffset || 0;
    siteHeader.classList.toggle("is-scrolled", y > 12);
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    const ratio = Math.min(Math.max(y / maxScroll, 0), 1);
    progressBar.style.setProperty("--scroll-progress", ratio.toFixed(4));
    sweepReveal();
  };

  const onScrollOrResize = () => {
    if (!rafPending) {
      rafPending = true;
      window.requestAnimationFrame(syncScrollUI);
    }
    if (trailTimer) window.clearTimeout(trailTimer);
    trailTimer = window.setTimeout(syncScrollUI, 160);
  };

  syncScrollUI();
  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });
}

const filterButtons = Array.from(document.querySelectorAll("[data-pub-filter]"));
const pubCards = Array.from(document.querySelectorAll("[data-pub-card]"));
const pubCount = document.querySelector("[data-pub-count]");

if (filterButtons.length && pubCards.length) {
  const applyFilter = (key) => {
    let visible = 0;
    pubCards.forEach((card) => {
      const cat = card.getAttribute("data-category") || "";
      const hasPdf = card.getAttribute("data-has-pdf") === "true";
      const match = key === "all" || (key === "pdf" ? hasPdf : cat === key);
      card.hidden = !match;
      if (match) {
        finalizeReveal(card);
        if (!prefersReducedMotion) {
          card.classList.remove("is-filtering");
          void card.offsetWidth;
          card.classList.add("is-filtering");
          card.style.animationDelay = `${Math.min(visible, 5) * 40}ms`;
          card.addEventListener(
            "animationend",
            () => {
              card.classList.remove("is-filtering");
              card.style.removeProperty("animation-delay");
            },
            { once: true }
          );
        }
        visible += 1;
      }
    });
    filterButtons.forEach((btn) => {
      const active = btn.getAttribute("data-pub-filter") === key;
      btn.setAttribute("aria-pressed", String(active));
    });
    if (pubCount) {
      pubCount.textContent = `${visible} yayın gösteriliyor`;
    }
  };

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyFilter(btn.getAttribute("data-pub-filter") || "all");
    });
  });
}

const form = document.querySelector("[data-contact-form]");
if (form) {
  const statusEl = form.querySelector("[data-form-status]");
  const submitBtn = form.querySelector('button[type="submit"]');
  const defaultBtnText = submitBtn ? submitBtn.textContent : "Gönder";
  const subjectSelect = form.querySelector('select[name="konu"]');

  if (subjectSelect) {
    const konuMap = {
      "bina-performans-analizi": "Bina performans analizi",
      "afet-yonetim-sistemi": "Afet yönetim sistemi",
      "3-goz-denetimleri": "3. göz denetimi",
      "is-kazasi-kok-neden-analizi": "İş kazası kök neden analizi",
      "kurumsal-dayaniklilik": "Kurumsal dayanıklılık",
      "risk-analizi-ve-kriz-yonetimi": "Risk analizi ve kriz yönetimi",
      egitim: "Kurumsal eğitim / tatbikat",
      egitimler: "Kurumsal eğitim / tatbikat",
      "patlamadan-korunma-dokumani": "PKD",
      pkd: "PKD",
      kitap: "Kitap siparişi",
      yayin: "Kitap siparişi",
    };
    const param = new URLSearchParams(window.location.search).get("konu");
    const mapped = param ? konuMap[param.toLowerCase()] : "";
    if (mapped) {
      const opt = Array.from(subjectSelect.options).find(
        (o) => o.value === mapped || o.textContent.trim() === mapped
      );
      if (opt) subjectSelect.value = opt.value;
    }
  }

  const showStatus = (text, isError) => {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.textContent = text;
    statusEl.classList.toggle("is-error", Boolean(isError));
    statusEl.setAttribute("role", isError ? "alert" : "status");
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitBtn?.disabled) return;

    const data = new FormData(form);
    const payload = {
      fullName: String(data.get("ad") || "").trim(),
      phone: String(data.get("telefon") || "").trim(),
      email: String(data.get("email") || "").trim(),
      courseTitle: String(data.get("konu") || "").trim(),
      message: String(data.get("mesaj") || "").trim(),
      website: String(data.get("website") || "").trim(),
      kvkkConsent: data.get("kvkk") === "on",
    };

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Gönderiliyor...";
    }
    showStatus("Talebiniz gönderiliyor...", false);

    try {
      // mailto: fallback applies ONLY if Firebase module never loaded at all.
      if (typeof window.ozSubmitLead !== "function") {
        showStatus("Kayıt servisi yüklenemedi; varsayılan e-posta uygulamanız açılıyor...", true);
        const subject = encodeURIComponent(`Web sitesi talebi: ${payload.courseTitle || "İletişim"}`);
        const body = encodeURIComponent(
          `Ad: ${payload.fullName}\nTelefon: ${payload.phone}\nE-posta: ${payload.email}\n\n${payload.message}`
        );
        window.location.href = `mailto:info@onurozbay.com.tr?subject=${subject}&body=${body}`;
        return;
      }

      const result = await window.ozSubmitLead(payload);
      if (!result?.ok) {
        showStatus(result?.error || "Talebiniz gönderilemedi. Lütfen tekrar deneyin.", true);
        return;
      }

      form.reset();
      showStatus(`Talebiniz başarıyla alındı. Başvuru no: ${result.referenceNumber}`, false);
    } catch (err) {
      const code = String(err?.code || "");
      if (code === "permission-denied") {
        showStatus("Başvuru kayıt izni reddedildi. Lütfen info@onurozbay.com.tr adresinden bize ulaşın.", true);
      } else if (code === "unavailable" || code === "deadline-exceeded" || !navigator.onLine) {
        showStatus("Ağ bağlantısı hatası. İnternet bağlantınızı kontrol edip tekrar deneyin.", true);
      } else {
        showStatus("Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin veya 0532 514 70 63 numarasından ulaşın.", true);
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultBtnText;
      }
    }
  });
}
