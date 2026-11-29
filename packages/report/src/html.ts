/**
 * The report as one self-contained HTML page (plan 8 step 01): no
 * JavaScript, no outside requests, a strict CSP. Everything from the
 * checked app or the agent (reasons, details, quotes, file names) is
 * untrusted and escaped; links come only from Ward's own index.
 */
import { triageCounts, type TriageItem } from "./decisions.js";
import type { Check, Report, Verdict } from "./schema.js";

export interface HtmlOptions {
  /** Source URL per ID (MASVS, MASTG, MASWE), from Ward's index. */
  links?: ReadonlyMap<string, string>;
  /** Shown in the footer, e.g. new Date().toISOString(). */
  generatedAt?: string;
  /** False when the citation check found issues (their evidence is gone). */
  citationsOk?: boolean;
  /** Triage items (decisions and new/changed state), shown per check. */
  triage?: readonly TriageItem[];
  /**
   * Review mode (/ward:review): the controls become one form that posts
   * to `action` (same origin, token in the query). `message` is shown
   * above it (the result of the last save).
   */
  review?: { action: string; message?: string };
}

const DECISION_LABEL = { fix: "To fix", accept: "Accepted", skip: "Skipped" };

const ORDER: (Verdict | "pending")[] = [
  "FAIL",
  "pending",
  "MANUAL",
  "NEEDS DYNAMIC",
  "NO FINDING",
  "N/A",
];

const LABEL: Record<Verdict | "pending", string> = {
  FAIL: "FAIL",
  pending: "To review",
  MANUAL: "Manual",
  "NEEDS DYNAMIC": "Needs a running app",
  "NO FINDING": "No finding",
  "N/A": "N/A",
};

const SLUG: Record<Verdict | "pending", string> = {
  FAIL: "fail",
  pending: "review",
  MANUAL: "manual",
  "NEEDS DYNAMIC": "dynamic",
  "NO FINDING": "nofinding",
  "N/A": "na",
};

// Control and bidi characters (newlines and tabs kept): they could make
// app text read as something else.
const UNSAFE = new RegExp(
  // eslint-disable-next-line no-control-regex -- matching them is the point
  "[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f-\\u009f\\u061c\\u200b-\\u200f\\u202a-\\u202e\\u2060\\u2066-\\u2069\\ufeff\\u{e0000}-\\u{e007f}]",
  "gu",
);

/** Escapes text for HTML content and quoted attributes. */
export function esc(s: string): string {
  return s
    .replace(UNSAFE, "�")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const slugOf = (v: Verdict | null) => SLUG[v ?? "pending"];

export function renderHtml(report: Report, opts: HtmlOptions = {}): string {
  const link = (id: string): string => {
    const url = opts.links?.get(id);
    return url && /^https:\/\/[^\s"'<>]+$/.test(url)
      ? `<a href="${esc(url)}" rel="noopener noreferrer">${esc(id)}</a>`
      : esc(id);
  };
  const pill = (v: Verdict | null) =>
    `<span class="pill v-${slugOf(v)}">${esc(LABEL[v ?? "pending"])}</span>`;
  const where = (e: { file: string; line: number }) =>
    `<code class="loc">${esc(e.file)}:${String(e.line)}</code>`;
  const items = new Map((opts.triage ?? []).map((i) => [i.check.id, i]));
  const open = (id: string) => {
    const i = items.get(id);
    return i !== undefined && i.state !== "same";
  };
  const formDone = new Set<string>();
  const anchored = new Set<string>();
  /** Each check's first row gets its id (a check can sit under several controls). */
  const anchor = (id: string): boolean => {
    if (anchored.has(id)) return false;
    anchored.add(id);
    return true;
  };
  const cardDecision = (id: string): string => {
    const i = items.get(id);
    if (!i) return "";
    const d = i.decision;
    const label = d
      ? ` · <b class="dec-${d.decision}">${DECISION_LABEL[d.decision]}</b>`
      : "";
    return `${label}${opts.review ? ` · <a href="#c-${esc(id)}">decide</a>` : ""}`;
  };
  const decide = (t: Check): string => {
    const i = items.get(t.id);
    if (!i) return "";
    const d = i.decision;
    const state =
      i.state === "new"
        ? ""
        : i.state === "changed"
          ? ' <span class="tag st">Changed since your decision</span>'
          : "";
    const badge = d
      ? `<p class="dec dec-${d.decision}"><b>${DECISION_LABEL[d.decision]}</b>${d.reason ? `: ${esc(d.reason)}` : ""}${state}</p>`
      : "";
    if (!opts.review) return badge;
    if (formDone.has(t.id))
      return `${badge}<p class="by">Decide it at its first place in the list.</p>`;
    formDone.add(t.id);
    const n = esc(t.id);
    const radio = (v: string, label: string) =>
      `<label><input type="radio" name="d:${n}" value="${v}"${(d?.decision ?? "none") === v ? " checked" : ""}> ${label}</label>`;
    return `${state ? `<p>${state}</p>` : ""}<fieldset class="decide"><legend>Your decision on ${n}</legend>
        ${radio("none", "Undecided")}${radio("fix", "Fix")}${radio("accept", "Accept")}${radio("skip", "Skip")}
        <input type="text" name="r:${n}" maxlength="500" placeholder="Reason (needed to accept)" value="${esc(d?.reason ?? "")}" aria-label="Reason for ${n}">
      </fieldset>`;
  };

  const scope =
    report.scope.groups.length === 8
      ? "All MASVS groups"
      : report.scope.groups.join(", ");
  const counts = report.counts.checks;

  // FAILs by finding: first evidence file:line, with every check on it.
  type Finding = {
    checks: Check[];
    ev: Check["evidence"][number] | undefined;
  };
  const findings = new Map<string, Finding>();
  for (const c of report.controls)
    for (const t of c.checks) {
      if (t.verdict !== "FAIL" || t.hardening === true) continue;
      const ev = t.evidence[0];
      const key = ev ? `${ev.file}:${String(ev.line)}` : `no evidence ${t.id}`;
      const f: Finding = findings.get(key) ?? { checks: [], ev };
      if (!f.checks.some((x) => x.id === t.id)) f.checks.push(t);
      findings.set(key, f);
    }

  const fixFirst =
    findings.size === 0
      ? `<p class="muted">No FAIL from Ward's checks.</p>`
      : [...findings.values()]
          .map(
            (f) => `<article class="finding">
  <header><span class="pill v-fail">FAIL</span>${f.ev ? where(f.ev) : '<span class="muted">No evidence kept</span>'}</header>
  <ul class="ids">${f.checks.map((t) => `<li>${link(t.id)} <span class="title">${esc(t.title)}</span>${cardDecision(t.id)}</li>`).join("")}</ul>
  ${f.checks[0]?.reason ? `<p>${esc(f.checks[0].reason)}</p>` : ""}
  ${evidenceList(f.checks[0]?.evidence ?? [], where)}
</article>`,
          )
          .join("\n");

  const filters = ORDER.filter((v) => (counts[v] ?? 0) > 0);
  const openCount = [...items.values()].filter(
    (i) => i.state !== "same",
  ).length;
  const filterBar = `<div class="filters" role="group" aria-label="Show checks">
  <input type="radio" name="f" id="f-all" checked><label for="f-all">All <b>${String(Object.values(counts).reduce((a, b) => a + b, 0))}</b></label>
  ${items.size > 0 ? `<input type="radio" name="f" id="f-open"><label for="f-open">New or changed <b>${String(openCount)}</b></label>` : ""}
  ${filters.map((v) => `<input type="radio" name="f" id="f-${SLUG[v]}"><label for="f-${SLUG[v]}">${esc(LABEL[v])} <b>${String(counts[v] ?? 0)}</b></label>`).join("\n  ")}
</div>`;

  const controls = report.controls
    .map((c) => {
      const kinds = new Set(c.checks.map((t) => slugOf(t.verdict)));
      if (c.checks.some((t) => open(t.id))) kinds.add("open");
      return `<details class="control ${[...kinds].map((k) => `has-${k}`).join(" ")}"${c.verdict === "FAIL" ? " open" : ""}>
  <summary>${CHEVRON}${pill(c.verdict)} <span class="cid">${link(c.id)}</span> <span class="title">${esc(c.title)}</span></summary>
  <ul class="checks">
${c.checks.map((t) => checkRow(t, link, pill, where, decide(t), open(t.id), anchor(t.id))).join("\n")}
  </ul>
</details>`;
    })
    .join("\n");

  const analyzers = report.analyzers
    .map(
      (a) => `<details class="analyzer">
  <summary><b>${esc(a.name)}</b> · ${String(a.filesInspected.length)} file(s) read${a.error ? ` · <span class="err">couldn't run</span>` : ""}</summary>
  ${a.error ? `<p class="err">${esc(a.error)}</p>` : ""}
  ${a.limits.length > 0 ? `<ul>${a.limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
  ${a.filesInspected.length > 0 ? `<details class="files"><summary>Files read</summary><ul>${a.filesInspected.map((f) => `<li><code>${esc(f)}</code></li>`).join("")}</ul></details>` : ""}
</details>`,
    )
    .join("\n");

  const mastg = report.stamps.mastg;
  const present = ORDER.filter((v) => (counts[v] ?? 0) > 0);
  const total = present.reduce((a, v) => a + (counts[v] ?? 0), 0);
  const bar = `<div class="bar" role="img" aria-label="${esc(present.map((v) => `${String(counts[v] ?? 0)} ${LABEL[v]}`).join(", "))}">${present.map((v) => `<span class="seg s-${SLUG[v]}" style="flex-grow:${String(counts[v] ?? 0)}"></span>`).join("")}</div>`;
  const chips = present
    .map(
      (v) =>
        `<li class="chip v-${SLUG[v]}"><i class="dot"></i><b>${String(counts[v] ?? 0)}</b> ${esc(LABEL[v])}</li>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action ${opts.review ? "'self'" : "'none'"}">
<meta name="referrer" content="no-referrer">
<title>Ward report</title>
<style>${CSS}</style>
</head>
<body>
<main>
<div class="appbar"><span class="mark">${MARK}Ward</span><span class="ver">${esc(report.stamps.wardVersion)}${opts.review ? " · review mode" : ""}</span></div>
<header class="top">
  <h1>Pre-publish check</h1>
  <p class="meta">${esc(scope)} · variant <code>${esc(report.scope.variant)}</code>${report.scope.profile ? ` · profile ${esc(report.scope.profile)}` : ""} · ${String(report.controls.length)} MASVS controls · ${String(total)} checks</p>
  ${bar}
  <ul class="chips">${chips}</ul>
  ${items.size > 0 ? `<p class="meta decs">Your decisions: ${triageLine(opts.triage ?? [])}</p>` : ""}
  ${opts.review?.message ? `<p class="saved${opts.review.message.includes("Not saved") ? " unsaved" : ""}" role="status">${esc(opts.review.message)}</p>` : ""}
  <p class="note">${INFO}<span>NO FINDING means Ward found nothing, not that the app is safe. Ward never says PASS.${opts.citationsOk === false ? " Some evidence failed the citation check and was removed." : ""}</span></p>
</header>

<section>
  <h2>Fix first <span class="count">${String(findings.size)}</span></h2>
  ${fixFirst}
</section>

<section>
  <h2>All controls</h2>
  <p class="muted">"To review" means Ward has no plain-code check for it: look at it yourself. Each ID links to its OWASP text.</p>
  ${opts.review ? `<form method="post" action="${esc(opts.review.action)}">` : ""}
  ${filterBar}
  <div class="controls">
${controls}
  </div>
  ${opts.review ? `<div class="savebar"><button type="submit">Save decisions</button><span class="muted">Saved to .ward/decisions.json. Commit it so your team sees them.</span></div></form>` : ""}
</section>

<section>
  <h2>What Ward read</h2>
  <p class="muted">Ward's analyzers are plain code. These are the files they read and what they can't see.</p>
${analyzers}
</section>

<footer>
  <p>Ward ${esc(report.stamps.wardVersion)}${mastg ? ` · OWASP MASTG ${esc(mastg.version)} (${esc(mastg.commit.slice(0, 7))})` : ""}${report.stamps.osvDate ? ` · OSV data ${esc(report.stamps.osvDate)}` : ""}${opts.generatedAt ? ` · written ${esc(opts.generatedAt)}` : ""}</p>
  <p>Check IDs, titles and linked texts are from OWASP MASVS, MASTG and MASWE, licensed CC BY-SA 4.0. Ward is not affiliated with OWASP.</p>
</footer>
</main>
</body>
</html>
`;
}

function evidenceList(
  ev: Check["evidence"],
  where: (e: { file: string; line: number }) => string,
): string {
  if (ev.length === 0) return "";
  return `<ul class="evidence">${ev
    .map(
      (e) =>
        `<li>${where(e)}${e.detail ? ` <span>${esc(e.detail)}</span>` : ""}${e.quote ? `<pre>${esc(e.quote)}</pre>` : ""}</li>`,
    )
    .join("")}</ul>`;
}

function triageLine(items: readonly TriageItem[]): string {
  const n = triageCounts(items);
  return `${String(n.fix)} to fix · ${String(n.accept)} accepted · ${String(n.skip)} skipped · ${String(n.open)} new or changed`;
}

function checkRow(
  t: Check,
  link: (id: string) => string,
  pill: (v: Verdict | null) => string,
  where: (e: { file: string; line: number }) => string,
  decision = "",
  isOpen = false,
  withId = true,
): string {
  const by =
    t.by === "analyzer"
      ? `Ward's ${t.analyzer ?? "analyzer"}`
      : t.by === "owasp"
        ? "OWASP index"
        : t.by === "agent"
          ? "agent"
          : "";
  return `    <li class="check is-${slugOf(t.verdict)}${isOpen ? " is-open" : ""}"${withId ? ` id="c-${esc(t.id)}"` : ""}>
      ${pill(t.verdict)}<div class="body">
      <div class="row">${link(t.id)} <span class="title">${esc(t.title)}</span>${t.hardening === true ? ' <span class="tag">hardening</span>' : ""}</div>
      ${t.reason ? `<p>${esc(t.reason)}</p>` : ""}
      ${evidenceList(t.evidence, where)}
      ${by ? `<p class="by">By ${esc(by)}</p>` : ""}
      ${decision}
      </div>
    </li>`;
}

const MARK = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor"/><path d="M7 10.5l3.6 11 4.4-8.5 4.4 8.5" fill="none" stroke="var(--bg)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path class="tick" d="M19.4 21.5 25.5 7" stroke-width="3.2" stroke-linecap="round"/></svg>`;
const INFO = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 7.2v4M8 4.8v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const CHEVRON = `<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const CSS = `
:root{color-scheme:light dark;
--bg:#ffffff;--surface:#f7f8fa;--raise:#ffffff;--fg:#0b0d12;--fg2:#3a3f4b;--muted:#5d6472;--line:#e5e7eb;--line2:#d4d7dd;
--accent:#2f56e0;--accent-bg:#eef2fe;
--fail:#c0262d;--fail-bg:#fdeeee;--fail-line:#f5c7c8;--review:#8a5a00;--review-bg:#fdf5e1;
--manual:#41516f;--manual-bg:#edf0f6;--dyn:#6a43b5;--dyn-bg:#f2edfb;
--ok:#21733a;--ok-bg:#e9f5ec;--na:#5d6472;--na-bg:#f0f1f3;
--mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace;
font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
@media (prefers-color-scheme:dark){:root{
--bg:#0b0d12;--surface:#11141b;--raise:#151922;--fg:#eceef2;--fg2:#c3c8d2;--muted:#959cab;--line:#222733;--line2:#2e3443;
--accent:#8aa4ff;--accent-bg:#1a2140;
--fail:#ff8d8d;--fail-bg:#2c1416;--fail-line:#5a2328;--review:#f0c262;--review-bg:#2a2210;
--manual:#adbbd8;--manual-bg:#1a2030;--dyn:#c4aaf5;--dyn-bg:#231c38;
--ok:#86d39b;--ok-bg:#132a1b;--na:#a2a8b5;--na-bg:#1c2029}}
*{box-sizing:border-box}
html{scrollbar-color:var(--line2) transparent}
body{margin:0;background:var(--bg);color:var(--fg);line-height:1.55;font-size:15px;-webkit-font-smoothing:antialiased}
::selection{background:var(--accent-bg);color:var(--fg)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
main{max-width:1000px;margin:0 auto;padding:0 20px 80px}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline;text-underline-offset:3px}
code,pre{font-family:var(--mono);font-size:13px}
.appbar{display:flex;justify-content:space-between;align-items:center;padding:18px 0;border-bottom:1px solid var(--line)}
.mark{display:inline-flex;align-items:center;gap:8px;font-weight:650;font-size:15px;letter-spacing:-.01em}
.logo{width:20px;height:20px;color:var(--fg)}.logo .tick{stroke:#6b8bff}@media (prefers-color-scheme:dark){.logo .tick{stroke:#2f56e0}}
.ver{font-family:var(--mono);font-size:12px;color:var(--muted)}
.top{padding:36px 0 8px}
h1{font-size:30px;line-height:1.15;margin:0 0 6px;letter-spacing:-.025em;font-weight:650}
h2{font-size:18px;margin:56px 0 14px;display:flex;gap:10px;align-items:baseline;letter-spacing:-.01em;font-weight:650}
.meta,.muted{color:var(--muted)}
.meta{margin:0 0 20px}.meta code{font-size:13px;color:var(--fg2)}
.decs{margin:14px 0 0}
.count{font-size:13px;color:var(--muted);font-weight:500;font-variant-numeric:tabular-nums;border:1px solid var(--line);border-radius:999px;padding:0 8px}
.bar{display:flex;height:10px;border-radius:999px;overflow:hidden;gap:2px;background:var(--surface);margin:0 0 14px}
.seg{min-width:3px}
.s-fail{background:var(--fail)}.s-review{background:var(--review)}.s-manual{background:var(--manual)}.s-dynamic{background:var(--dyn)}.s-nofinding{background:var(--ok)}.s-na{background:var(--na)}
.chips{list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;padding:0;margin:0}
.chip{display:inline-flex;align-items:center;gap:6px;font-size:14px;color:var(--fg2);background:none!important}
.chip b{color:var(--fg);font-variant-numeric:tabular-nums}
.dot{width:8px;height:8px;border-radius:2px;background:currentColor;display:inline-block}
.chip.v-fail .dot{background:var(--fail)}.chip.v-review .dot{background:var(--review)}.chip.v-manual .dot{background:var(--manual)}.chip.v-dynamic .dot{background:var(--dyn)}.chip.v-nofinding .dot{background:var(--ok)}.chip.v-na .dot{background:var(--na)}
.chip.v-fail,.chip.v-review,.chip.v-manual,.chip.v-dynamic,.chip.v-nofinding,.chip.v-na{color:var(--fg2)}
.note{display:flex;gap:10px;align-items:flex-start;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:10px 14px;color:var(--fg2);margin:24px 0 0;font-size:14px}
.note svg{width:16px;height:16px;flex:none;margin-top:3px;color:var(--muted)}
.pill{display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:600;letter-spacing:.01em;height:20px;padding:0 7px;border-radius:5px;white-space:nowrap;vertical-align:1px;border:1px solid transparent}
.v-fail{color:var(--fail);background:var(--fail-bg)}.v-review{color:var(--review);background:var(--review-bg)}
.v-manual{color:var(--manual);background:var(--manual-bg)}.v-dynamic{color:var(--dyn);background:var(--dyn-bg)}
.v-nofinding{color:var(--ok);background:var(--ok-bg)}.v-na{color:var(--na);background:var(--na-bg)}
.finding{background:var(--raise);border:1px solid var(--line);border-radius:10px;margin:0 0 12px;overflow:hidden}
.finding>header{display:flex;gap:10px;align-items:center;padding:10px 16px;background:var(--fail-bg);border-bottom:1px solid var(--fail-line);font-weight:600}
.finding>header .loc{font-size:13px;color:var(--fg)}
.finding>header .pill{background:var(--fail);color:var(--bg)}
.finding>.ids,.finding>p,.finding>.evidence{margin-left:16px;margin-right:16px}
.finding>p{margin-top:8px;margin-bottom:8px;color:var(--fg2)}
.finding>.evidence{margin-bottom:14px}
.ids{list-style:none;padding:0;margin:12px 0 8px}.ids li{margin:2px 0}
.ids a,.row a,.cid a{font-family:var(--mono);font-size:13px;font-weight:500}
.title{color:var(--fg)}
.loc{overflow-wrap:anywhere;color:var(--fg2)}
pre{background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:8px 10px;margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--fg2)}
.evidence{list-style:none;padding:0;margin:8px 0}.evidence li{margin:4px 0;color:var(--fg2)}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0}
.filters input{position:absolute;opacity:0;pointer-events:none}
.filters label{border:1px solid var(--line);border-radius:7px;padding:5px 11px;cursor:pointer;font-size:13.5px;background:var(--bg);color:var(--fg2);transition:background-color .15s,border-color .15s}
.filters label b{font-weight:600;font-variant-numeric:tabular-nums;color:var(--muted);margin-left:2px}
.filters label:hover{border-color:var(--line2);background:var(--surface)}
.filters input:checked+label{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.filters input:checked+label b{color:inherit;opacity:.7}
.filters input:focus-visible+label{outline:2px solid var(--accent);outline-offset:2px}
.controls{border:1px solid var(--line);border-radius:10px;overflow:hidden}
.control{border-top:1px solid var(--line);background:var(--bg)}
.control:first-child{border-top:0}
.control>summary{cursor:pointer;padding:12px 16px;list-style:none;display:flex;align-items:baseline;gap:8px}
.control>summary::-webkit-details-marker{display:none}
.control>summary:hover{background:var(--surface)}
.control>summary .title{color:var(--fg2)}
.chev{width:14px;height:14px;flex:none;align-self:center;color:var(--muted);transition:transform .15s}
.control[open]>summary .chev{transform:rotate(90deg)}
.control .cid{white-space:nowrap}
.checks{list-style:none;margin:0;padding:0 16px 4px 38px;background:var(--surface);border-top:1px solid var(--line)}
.check{display:grid;grid-template-columns:128px 1fr;gap:12px;border-top:1px solid var(--line);padding:12px 0}
.check:first-child{border-top:0}
.check>.pill{justify-self:start;margin-top:1px}
.check p{margin:4px 0;color:var(--fg2)}
.body{min-width:0}
.by{font-size:12.5px;color:var(--muted)!important}
.tag{font-size:11.5px;border:1px solid var(--line2);border-radius:4px;padding:0 6px;color:var(--muted)}
.analyzer{border-top:1px solid var(--line);padding:10px 0}
.analyzer>summary{cursor:pointer}
.analyzer ul{margin:8px 0;padding-left:20px;color:var(--muted)}
.files summary{cursor:pointer;color:var(--muted);font-size:14px}
.err{color:var(--fail)}
.dec{margin:6px 0;font-size:14px}.dec-fix b{color:var(--fail)}.dec-accept b{color:var(--ok)}.dec-skip b{color:var(--muted)}
.st{border-color:var(--review);color:var(--review)}
.decide{border:1px dashed var(--line2);border-radius:8px;padding:8px 12px 10px;margin:10px 0 2px;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;background:var(--bg)}
.decide:has(input[value=fix]:checked),.decide:has(input[value=accept]:checked),.decide:has(input[value=skip]:checked){border-style:solid}
.decide:has(input[value=fix]:checked){border-color:var(--fail-line)}
.decide legend{font-size:12px;color:var(--muted);padding:0 4px}
.decide label{font-size:14px;cursor:pointer;white-space:nowrap;display:inline-flex;gap:5px;align-items:center}
.decide input[type=radio]{accent-color:var(--accent);margin:0}
.decide input[type=text]{flex:1 1 220px;min-width:0;font:inherit;font-size:14px;padding:6px 10px;border:1px solid var(--line2);border-radius:6px;background:var(--bg);color:var(--fg);caret-color:var(--accent)}
.decide input[type=text]:focus{outline:2px solid var(--accent);outline-offset:-1px;border-color:transparent}
.savebar{position:sticky;bottom:0;display:flex;flex-wrap:wrap;gap:14px;align-items:center;padding:14px 0;margin-top:16px;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-top:1px solid var(--line)}
.savebar button{font:inherit;font-weight:600;font-size:14px;padding:9px 18px;border-radius:8px;border:0;background:var(--fg);color:var(--bg);cursor:pointer}
.savebar button:hover{opacity:.88}
.savebar button:disabled{opacity:.45;cursor:not-allowed}
.saved{border:1px solid var(--ok);background:var(--ok-bg);color:var(--fg);border-radius:8px;padding:10px 14px;margin:18px 0 0;font-size:14px}
.saved.unsaved{border-color:var(--fail);background:var(--fail-bg)}
.ids .dec-fix{color:var(--fail)}.ids .dec-accept{color:var(--ok)}.ids .dec-skip{color:var(--muted)}
body:has(#f-open:checked) .check:not(.is-open),body:has(#f-open:checked) .control:not(.has-open){display:none}
footer{margin-top:64px;border-top:1px solid var(--line);padding-top:18px;color:var(--muted);font-size:13px}
footer p{margin:4px 0}
@media (max-width:640px){
h1{font-size:25px}
.checks{padding:0 12px 4px 12px}
.check{grid-template-columns:1fr;gap:6px}
.control>summary{flex-wrap:wrap;padding:12px}
.control>summary .title{flex-basis:100%;padding-left:22px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
${(["fail", "review", "manual", "dynamic", "nofinding", "na"] as const)
  .map(
    (s) =>
      `body:has(#f-${s}:checked) .check:not(.is-${s}),body:has(#f-${s}:checked) .control:not(.has-${s}){display:none}body:has(#f-${s}:checked) .control.has-${s}{display:block}`,
  )
  .join("\n")}
`;
