/* global document, window, IntersectionObserver, setTimeout, clearTimeout */
// Demo tour: a horizontal scroll-snap track that works on its own (swipe,
// the step links). This adds the side arrows, the step bar's state,
// arrow keys, and fits the box to the current step's height.
const root = document.querySelector(".tour");
if (root) {
  const track = root.querySelector(".track");
  const slides = [...track.children];
  const prev = root.querySelector(".prev");
  const next = root.querySelector(".next");
  const steps = [...root.querySelectorAll(".tour-steps a")];
  const live = root.querySelector("[aria-live]");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let at = -1;
  let jumping = 0;

  const fit = () => {
    track.style.height = `${slides[at].offsetHeight}px`;
  };
  const show = (n) => {
    if (n === at) return;
    at = n;
    fit();
    prev.disabled = n === 0;
    next.disabled = n === slides.length - 1;
    steps.forEach((a, i) => {
      a.classList.toggle("done", i < n);
      if (i === n) a.setAttribute("aria-current", "step");
      else a.removeAttribute("aria-current");
    });
    live.textContent = `Step ${n + 1} of ${slides.length}: ${slides[n].querySelector("h2").textContent}`;
  };
  const go = (n) => {
    const to = Math.max(0, Math.min(slides.length - 1, n));
    // Ignore the steps passed on the way while the scroll runs.
    clearTimeout(jumping);
    jumping = setTimeout(() => (jumping = 0), 900);
    track.scrollTo({
      left: slides[to].offsetLeft,
      behavior: still.matches ? "auto" : "smooth",
    });
    show(to);
  };

  root.classList.add("js-on");
  show(0);
  live.textContent = "";
  prev.addEventListener("click", () => go(at - 1));
  next.addEventListener("click", () => go(at + 1));
  steps.forEach((a, i) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      go(i);
    }),
  );
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else return;
    e.preventDefault();
  });
  window.addEventListener("resize", fit);
  track.addEventListener("scrollend", () => {
    clearTimeout(jumping);
    jumping = 0;
  });
  root
    .querySelectorAll("img")
    .forEach((img) => img.addEventListener("load", fit));
  // Swipes update the step bar too.
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting && !jumping) show(slides.indexOf(e.target));
    },
    { root: track, threshold: 0.6 },
  );
  slides.forEach((s) => seen.observe(s));
}
