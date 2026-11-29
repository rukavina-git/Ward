/* global document, navigator, setTimeout */
// Copy buttons on the landing page (kept out of the HTML so the site's
// CSP can forbid inline scripts).
document.querySelectorAll("[data-copy]").forEach((b) =>
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
    } catch {
      return;
    }
    const label = b.querySelector("span");
    b.dataset.done = "";
    label.textContent = "Copied";
    setTimeout(() => {
      delete b.dataset.done;
      label.textContent = "Copy";
    }, 1600);
  }),
);
