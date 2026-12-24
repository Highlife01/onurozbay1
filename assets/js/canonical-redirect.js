(function () {
  var TARGET_HOST = "www.onurozbay.com.tr";
  var host = String(window.location.hostname || "").toLowerCase();
  if (!host || host === TARGET_HOST || host === "localhost" || host === "127.0.0.1") return;
  if (host !== "onurozbay.com.tr" && host !== "onurozbay1.web.app" && host !== "onurozbay1.firebaseapp.com") return;
  if (new URLSearchParams(window.location.search).get("noredirect") === "1") return;

  var targetUrl = "https://" + TARGET_HOST + window.location.pathname + window.location.search + window.location.hash;
  if (typeof fetch !== "function") return;

  // Redirect automatically once www.onurozbay.com.tr DNS + HTTPS are reachable,
  // avoiding a dead page while custom domain DNS records are still pending.
  var controller = typeof AbortController === "function" ? new AbortController() : null;
  var timer = controller ? setTimeout(function () { controller.abort(); }, 2500) : null;
  fetch("https://" + TARGET_HOST + "/robots.txt", {
    method: "GET",
    mode: "no-cors",
    cache: "no-store",
    signal: controller ? controller.signal : undefined
  })
    .then(function () {
      if (timer) clearTimeout(timer);
      window.location.replace(targetUrl);
    })
    .catch(function () {
      if (timer) clearTimeout(timer);
    });
})();
