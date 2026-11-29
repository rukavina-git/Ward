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
  <header>${f.ev ? where(f.ev) : '<span class="muted">No evidence kept</span>'}</header>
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
  <summary>${pill(c.verdict)} <span class="cid">${link(c.id)}</span> <span class="title">${esc(c.title)}</span></summary>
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
  const chips = ORDER.filter((v) => (counts[v] ?? 0) > 0)
    .map(
      (v) =>
        `<li class="chip v-${SLUG[v]}"><b>${String(counts[v] ?? 0)}</b> ${esc(LABEL[v])}</li>`,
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
<header class="top">
  <p class="brand">Ward</p>
  <h1>Pre-publish check</h1>
  <p class="meta">${esc(scope)} · variant ${esc(report.scope.variant)}${report.scope.profile ? ` · profile ${esc(report.scope.profile)}` : ""} · ${String(report.controls.length)} MASVS controls</p>
  <ul class="chips">${chips}</ul>
  ${items.size > 0 ? `<p class="meta">Your decisions: ${triageLine(opts.triage ?? [])}</p>` : ""}
  ${opts.review?.message ? `<p class="saved${opts.review.message.includes("Not saved") ? " unsaved" : ""}" role="status">${esc(opts.review.message)}</p>` : ""}
  <p class="note">NO FINDING means Ward found nothing, not that the app is safe. Ward never says PASS.${opts.citationsOk === false ? " Some evidence failed the citation check and was removed." : ""}</p>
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
      <div class="row">${pill(t.verdict)} ${link(t.id)} <span class="title">${esc(t.title)}</span>${t.hardening === true ? ' <span class="tag">hardening</span>' : ""}</div>
      ${t.reason ? `<p>${esc(t.reason)}</p>` : ""}
      ${evidenceList(t.evidence, where)}
      ${by ? `<p class="by">By ${esc(by)}</p>` : ""}
      ${decision}
    </li>`;
}

const CSS = `
:root{--bg:#fbfaf7;--fg:#1d1c1a;--muted:#6b675f;--line:#e4e0d6;--card:#fff;
--fail:#b42318;--fail-bg:#fdecea;--review:#7a4b00;--review-bg:#fff4d6;
--manual:#3b4a6b;--manual-bg:#e8edf7;--dyn:#5b3f8c;--dyn-bg:#efe8fa;
--ok:#2f6b3a;--ok-bg:#e6f2e8;--na:#5f5f5f;--na-bg:#ececec;--link:#1f4fb8;
font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#141413;--fg:#ecebe6;--muted:#a19d94;--line:#2d2c29;--card:#1c1b19;
--fail:#ff8a7a;--fail-bg:#3a1714;--review:#f5c66b;--review-bg:#33280f;--manual:#a9bce6;--manual-bg:#1d2638;
--dyn:#c9b2f2;--dyn-bg:#2a2140;--ok:#8fd19b;--ok-bg:#16291a;--na:#bdbdbd;--na-bg:#2a2a2a;--link:#8fb3ff}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);line-height:1.5;font-size:15px}
main{max-width:980px;margin:0 auto;padding:24px 16px 64px}
a{color:var(--link)}
h1{font-size:28px;margin:0 0 4px;letter-spacing:-.01em}
h2{font-size:19px;margin:40px 0 12px;display:flex;gap:8px;align-items:baseline}
.brand{margin:0;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:12px;color:var(--muted)}
.meta,.muted{color:var(--muted)}
.meta{margin:0 0 16px}
.note{border-left:3px solid var(--line);padding:4px 0 4px 12px;color:var(--muted);margin:16px 0 0}
.count{font-size:14px;color:var(--muted);font-weight:500}
.chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:0}
.chip{padding:4px 10px;border-radius:999px;font-size:14px}
.pill{display:inline-block;font-size:12px;font-weight:600;padding:1px 8px;border-radius:999px;white-space:nowrap;vertical-align:1px}
.v-fail{color:var(--fail);background:var(--fail-bg)}.v-review{color:var(--review);background:var(--review-bg)}
.v-manual{color:var(--manual);background:var(--manual-bg)}.v-dynamic{color:var(--dyn);background:var(--dyn-bg)}
.v-nofinding{color:var(--ok);background:var(--ok-bg)}.v-na{color:var(--na);background:var(--na-bg)}
.finding{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--fail);border-radius:8px;padding:12px 16px;margin:0 0 12px}
.finding header{font-weight:600}
.finding p{margin:8px 0}
.ids{list-style:none;padding:0;margin:8px 0}
.title{color:var(--fg)}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
.loc{overflow-wrap:anywhere}
pre{background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:8px;margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.evidence{list-style:none;padding:0;margin:8px 0}.evidence li{margin:4px 0}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 16px}
.filters input{position:absolute;opacity:0;pointer-events:none}
.filters label{border:1px solid var(--line);border-radius:999px;padding:4px 12px;cursor:pointer;font-size:14px;background:var(--card)}
.filters input:checked+label{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.filters input:focus-visible+label{outline:2px solid var(--link);outline-offset:2px}
.control{background:var(--card);border:1px solid var(--line);border-radius:8px;margin:0 0 8px}
.control>summary{cursor:pointer;padding:10px 14px;list-style-position:inside}
.control .cid{font-weight:600;white-space:nowrap}
.checks{list-style:none;margin:0;padding:0 14px 8px}
.check{border-top:1px solid var(--line);padding:10px 0}
.check p{margin:6px 0}
.by{font-size:13px;color:var(--muted)}
.tag{font-size:12px;border:1px solid var(--line);border-radius:4px;padding:0 6px;color:var(--muted)}
.analyzer{border-top:1px solid var(--line);padding:8px 0}
.analyzer>summary{cursor:pointer}
.analyzer ul{margin:8px 0;padding-left:20px;color:var(--muted)}
.err{color:var(--fail)}
.dec{margin:6px 0;font-size:14px}.dec-fix b{color:var(--fail)}.dec-accept b{color:var(--ok)}.dec-skip b{color:var(--muted)}
.st{border-color:var(--review);color:var(--review)}
.decide{border:1px dashed var(--line);border-radius:8px;padding:8px 10px;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}
.decide legend{font-size:12px;color:var(--muted);padding:0 4px}
.decide label{font-size:14px;cursor:pointer;white-space:nowrap}
.decide input[type=text]{flex:1 1 220px;min-width:0;font:inherit;font-size:14px;padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
.savebar{position:sticky;bottom:0;display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:12px 0;background:var(--bg);border-top:1px solid var(--line)}
.savebar button{font:inherit;font-weight:600;padding:8px 18px;border-radius:8px;border:0;background:var(--fg);color:var(--bg);cursor:pointer}
.saved{border-left:3px solid var(--ok);padding:4px 0 4px 12px;margin:16px 0 0}
.saved.unsaved{border-color:var(--fail)}
.ids .dec-fix{color:var(--fail)}.ids .dec-accept{color:var(--ok)}.ids .dec-skip{color:var(--muted)}
body:has(#f-open:checked) .check:not(.is-open),body:has(#f-open:checked) .control:not(.has-open){display:none}
footer{margin-top:48px;border-top:1px solid var(--line);padding-top:16px;color:var(--muted);font-size:13px}
${(["fail", "review", "manual", "dynamic", "nofinding", "na"] as const)
  .map(
    (s) =>
      `body:has(#f-${s}:checked) .check:not(.is-${s}),body:has(#f-${s}:checked) .control:not(.has-${s}){display:none}body:has(#f-${s}:checked) .control.has-${s}{display:block}`,
  )
  .join("\n")}
`;
