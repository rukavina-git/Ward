/* global document, fetch, location, history, URLSearchParams, setTimeout, clearTimeout */
// In-browser search: Ward's own BM25 code (packages/core) over the same
// chunks the MCP `search` tool uses. Named IDs come first, like the tool.
import { ChunkSearch, TUNED_SEARCH } from "./core/search.js";

const q = document.getElementById("q");
const status = document.getElementById("status");
const list = document.getElementById("results");
const ID =
  /\b(MAS(?:VS-[A-Z]+-\d+|TG-(?:TEST|DEMO|TECH|TOOL|BEST)-\d{4}|WE-\d{4}))\b/gi;

const esc = (s) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

let engine;
let byRecord;
let byChunk;

async function load() {
  const data = await (await fetch("../assets/search-data.json")).json();
  byRecord = new Map(data.records.map((r) => [r.id, r]));
  byChunk = new Map(data.chunks.map((c) => [c.id, c]));
  engine = new ChunkSearch(data.chunks, byRecord, {
    stopwords: TUNED_SEARCH.stopwords,
    stem: TUNED_SEARCH.stem,
    titleWeight: TUNED_SEARCH.titleWeight,
  });
}

function snippet(text, words) {
  const clean = text
    .replace(/\{\{[^}]*\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const lower = clean.toLowerCase();
  let at = -1;
  for (const w of words) {
    at = lower.indexOf(w.toLowerCase());
    if (at >= 0) break;
  }
  const start = Math.max(0, at - 80);
  let s = clean.slice(start, start + 260);
  if (start > 0) s = "…" + s;
  if (start + 260 < clean.length) s += "…";
  let html = esc(s);
  for (const w of words) {
    if (w.length < 3) continue;
    const re = new RegExp(
      `(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\w*)`,
      "gi",
    );
    html = html.replace(re, "<mark>$1</mark>");
  }
  return html;
}

function row(record, chunk, words) {
  const url = chunk?.url ?? record.url;
  const section = chunk?.section?.length ? chunk.section.join(" › ") : "";
  return `<li><div class="top"><a class="rid" href="${esc(url)}" rel="noopener">${esc(record.id)}</a><span class="rt">${esc(record.title)}</span><span class="kind">${esc(record.kind)}</span></div>${section ? `<p class="sec">${esc(section)}</p>` : ""}${chunk ? `<p>${snippet(chunk.text, words)}</p>` : ""}</li>`;
}

function run(query) {
  const text = query.trim();
  const params = new URLSearchParams(location.search);
  if (text) params.set("q", text);
  else params.delete("q");
  history.replaceState(
    null,
    "",
    `${location.pathname}${params.size ? `?${params}` : ""}`,
  );
  if (!text) {
    list.innerHTML = "";
    status.textContent = "Type a question, a term or an ID.";
    return;
  }
  const out = [];
  const shown = new Set();
  for (const m of text.matchAll(ID)) {
    const r = byRecord.get(m[1].toUpperCase());
    if (r && !shown.has(r.id)) {
      shown.add(r.id);
      out.push(row(r, undefined, []));
    }
  }
  const words = engine.words(text).map((w) => w.word);
  for (const hit of engine.search(text, TUNED_SEARCH)) {
    if (shown.has(hit.record)) continue;
    shown.add(hit.record);
    const r = byRecord.get(hit.record);
    if (r) out.push(row(r, byChunk.get(hit.chunk), words));
    if (out.length >= 20) break;
  }
  const missing = engine.unmatchedTerms(text);
  status.textContent = out.length
    ? `${out.length} result${out.length === 1 ? "" : "s"}, best match first${missing.length ? `. Not found anywhere: ${missing.join(", ")}` : ""}.`
    : "Nothing matched. Try other words or an ID like MASTG-TEST-0226.";
  list.innerHTML = out.join("");
}

q.form?.addEventListener("submit", (e) => e.preventDefault());
let timer;
q.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => run(q.value), 120);
});
document.querySelectorAll(".chips button").forEach((b) =>
  b.addEventListener("click", () => {
    q.value = b.textContent;
    run(q.value);
    q.focus();
  }),
);

try {
  await load();
  const initial = new URLSearchParams(location.search).get("q");
  if (initial) q.value = initial;
  run(q.value);
} catch {
  status.textContent =
    "The search index couldn't load. Reload the page to try again.";
}
