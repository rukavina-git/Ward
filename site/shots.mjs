/* global document, window, console */
// Screenshots for the demo page, taken from the real pages the site build
// writes (site/dist), in light and dark. Run after `npm run site:build`:
//   npm run site:shots
// Images go to site/src/demo/ and are committed: Vercel has no browser.
// site/src/demo/shots.json records what the images show; the site build
// warns when Ward's output no longer matches it.
import { chromium } from "playwright";
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, "dist");
const outDir = path.join(here, "src/demo");
mkdirSync(outDir, { recursive: true });
const url = (rel) => pathToFileURL(path.join(dist, rel)).href;

// Each shot: page, what to outline, and the area to keep.
const SHOTS = [
  {
    name: "overview",
    page: "sample-report/report.html",
    outline: [".note"],
    from: "h1",
    to: ".note",
  },
  {
    name: "finding",
    page: "sample-report/report.html",
    outline: ["finding:MASTG-TEST-0226 header .loc"],
    from: "finding:MASTG-TEST-0226",
    to: "finding:MASTG-TEST-0226",
  },
  {
    name: "not-checked",
    page: "sample-report/report.html",
    open: "control:has-review",
    outline: [],
    from: "control:has-review",
    to: "control:has-review",
    keepRows: 6,
    keepRowsSm: 3,
  },
  {
    name: "decide",
    page: "demo/review/page.html",
    outline: ["#c-MASTG-TEST-0226 fieldset.decide"],
    from: "#c-MASTG-TEST-0226",
    to: "#c-MASTG-TEST-0226",
  },
  {
    name: "accept",
    page: "demo/review/page.html",
    outline: ["#c-MASTG-TEST-0355 fieldset.decide input[type=text]"],
    from: "#c-MASTG-TEST-0355",
    to: "#c-MASTG-TEST-0355",
  },
];

// Runs in the page: resolves the small selector language above.
function inPage(shot) {
  const one = (sel) => {
    const [head, ...rest] = sel.split(" ");
    let base;
    if (head.startsWith("finding:")) {
      const id = head.slice(8);
      base = [...document.querySelectorAll("article.finding")].find((a) =>
        a.querySelector(".ids")?.textContent.includes(id),
      );
    } else if (head.startsWith("control:")) {
      base = document.querySelector(`details.control.${head.slice(8)}`);
    } else base = document.querySelector(head);
    if (!base) throw new Error(`not found: ${sel}`);
    if (rest.length === 0) return [base];
    const found = [...base.querySelectorAll(rest.join(" "))];
    if (found.length === 0) throw new Error(`not found: ${sel}`);
    return found;
  };
  // The site's note line is not part of Ward's UI.
  document.body.firstElementChild?.remove();
  if (shot.open) one(`control:${shot.open.slice(8)}`)[0].open = true;
  const style = document.createElement("style");
  style.textContent =
    ".ward-hl{outline:2.5px solid var(--accent);outline-offset:4px;border-radius:6px}";
  document.head.append(style);
  for (const sel of shot.outline)
    for (const el of one(sel).slice(0, 1)) el.classList.add("ward-hl");
  // Only the shot's subject stays visible: neighbours would show as
  // slivers at the crop's edges.
  if (shot.from === shot.to)
    for (
      let n = one(shot.from)[0];
      n && n !== document.body;
      n = n.parentElement
    )
      for (const sib of n.parentElement?.children ?? [])
        if (sib !== n) sib.style.visibility = "hidden";
  if (shot.keepRows)
    one(shot.from)[0]
      .querySelectorAll(".checks > li")
      .forEach((li, i) => {
        if (i >= shot.keepRows) li.style.display = "none";
      });
  const a = one(shot.from)[0].getBoundingClientRect();
  const b = one(shot.to)[0].getBoundingClientRect();
  const pad = 14;
  const x = Math.max(0, Math.min(a.left, b.left) - pad);
  const y = Math.max(0, a.top + window.scrollY - pad);
  const right = Math.max(a.right, b.right) + pad;
  let h = b.bottom + window.scrollY + pad - y;
  if (shot.maxHeight) h = Math.min(h, shot.maxHeight);
  return { x, y, width: right - x, height: h };
}

const browser = await chromium.launch();
// Wide shots for desktop, narrow ones (the report's phone layout) for
// phones, where a wide shot would shrink to unreadable text.
const SIZES = [
  ["", 700],
  ["-sm", 360],
];
for (const scheme of ["light", "dark"])
  for (const [suffix, width] of SIZES) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      deviceScaleFactor: 2,
      colorScheme: scheme,
    });
    for (const shot of SHOTS) {
      await page.goto(url(shot.page));
      const clip = await page.evaluate(inPage, {
        ...shot,
        keepRows: (suffix && shot.keepRowsSm) || shot.keepRows,
      });
      const file = path.join(outDir, `${shot.name}-${scheme}${suffix}.png`);
      await page.screenshot({ path: file, clip, fullPage: true });
      console.log(
        `${path.relative(here, file)} ${Math.round(clip.width)}x${Math.round(clip.height)}`,
      );
    }
    await page.close();
  }
await browser.close();
copyFileSync(
  path.join(dist, "demo/shots-source.json"),
  path.join(outDir, "shots.json"),
);
console.log("shots.json updated");
