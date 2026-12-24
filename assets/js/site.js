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

  const showStatus = (text, isError) => {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.textContent = text;
    statusEl.classList.toggle("is-error", Boolean(isError));
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      fullName: String(data.get("ad") || "").trim(),
      phone: String(data.get("telefon") || "").trim(),
      email: String(data.get("email") || "").trim(),
      courseTitle: String(data.get("konu") || "").trim(),
      message: String(data.get("mesaj") || "").trim(),
      kvkkConsent: data.get("kvkk") === "on",
    };

    if (submitBtn) submitBtn.disabled = true;
    showStatus("Talebiniz gönderiliyor...", false);

    try {
      if (typeof window.ozSubmitLead === "function") {
        const result = await window.ozSubmitLead(payload);
        if (!result?.ok) {
          showStatus(result?.error || "Form gönderilemedi.", true);
          return;
        }
        form.reset();
        showStatus(`Talebiniz alındı. Başvuru no: ${result.referenceNumber}`, false);
        return;
      }
      throw new Error("auth-unavailable");
    } catch {
      const subject = encodeURIComponent(`Web sitesi talebi: ${payload.courseTitle || "İletişim"}`);
      const body = encodeURIComponent(
        `Ad: ${payload.fullName}\nTelefon: ${payload.phone}\nE-posta: ${payload.email}\n\n${payload.message}`
      );
      window.location.href = `mailto:info@onurozbay.com.tr?subject=${subject}&body=${body}`;
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
