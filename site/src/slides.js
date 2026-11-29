/* global document, window, IntersectionObserver, setTimeout, clearTimeout */
// Demo slides: a horizontal scroll-snap track that works on its own
// (swipe, scrollbar, the dot links). This adds the arrows, the counter,
// keyboard keys and the current dot.
const root = document.querySelector(".slides");
if (root) {
  const track = root.querySelector(".track");
  const slides = [...track.children];
  const prev = root.querySelector(".prev");
  const next = root.querySelector(".next");
  const count = root.querySelector(".slides-count b");
  const dots = [...root.querySelectorAll(".dots a")];
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let at = 0;
  let jumping = 0;

  // Each slide keeps its own height instead of the tallest one's.
  const fit = () => {
    track.style.height = `${slides[at].offsetHeight}px`;
  };
  const show = (n) => {
    at = n;
    fit();
    count.textContent = String(n + 1);
    prev.disabled = n === 0;
    next.disabled = n === slides.length - 1;
    dots.forEach((d, i) =>
      i === n
        ? d.setAttribute("aria-current", "step")
        : d.removeAttribute("aria-current"),
    );
  };
  const go = (n) => {
    const to = Math.max(0, Math.min(slides.length - 1, n));
    // Ignore the slides passed on the way while the scroll runs.
    clearTimeout(jumping);
    jumping = setTimeout(() => (jumping = 0), 900);
    track.scrollTo({
      left: slides[to].offsetLeft,
      behavior: still.matches ? "auto" : "smooth",
    });
    show(to);
  };

  root.classList.add("js-on");
  window.addEventListener("resize", fit);
  track.addEventListener("scrollend", () => {
    clearTimeout(jumping);
    jumping = 0;
  });
  root
    .querySelectorAll("img")
    .forEach((img) => img.addEventListener("load", fit));
  show(0);
  prev.addEventListener("click", () => go(at - 1));
  next.addEventListener("click", () => go(at + 1));
  dots.forEach((d, i) =>
    d.addEventListener("click", (e) => {
      e.preventDefault();
      go(i);
    }),
  );
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else return;
    e.preventDefault();
  });
  // Swipes and scrollbar drags update the counter too.
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting && !jumping) show(slides.indexOf(e.target));
    },
    { root: track, threshold: 0.6 },
  );
  slides.forEach((s) => seen.observe(s));
}
