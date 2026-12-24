const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}

const form = document.querySelector("[data-contact-form]");
if (form) {
  const statusEl = form.querySelector("[data-form-status]");
  const submitBtn = form.querySelector('button[type="submit"]');
  const defaultBtnText = submitBtn ? submitBtn.textContent : "Gönder";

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
