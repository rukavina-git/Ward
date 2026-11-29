/* global console */
/**
 * Builds the static site into site/dist (Plan 9). No framework: pages are
 * template strings, every number comes from a real run or a results file.
 *
 *   npm run build && node site/build.mjs
 *
 * - Sample report: a fresh /ward:check of fixtures/example-app (plain
 *   code, no LLM), rendered by the same renderHtml the plugin uses.
 * - Search: Ward's own BM25 code (packages/core/dist) and index, in the
 *   browser.
 * - Eval: tables read from evals/results and docs/measurements.md.
 */
import {
  copyFileSync,
  existsSync,
  readdirSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const repo = path.resolve(import.meta.dirname, "..");
const out = path.join(repo, "site/dist");
const src = path.join(repo, "site/src");
const GH = "https://github.com/rukavina-git/Ward";
const INSTALL = "/plugin install ward --marketplace rukavina-git/Ward";

const { writeReportTool } = await import(
  path.join(repo, "packages/mcp/dist/write-report-tool.js")
);
const { WARD_VERSION: VERSION } = await import(
  path.join(repo, "packages/mcp/dist/version.js")
);

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// ---------------------------------------------------------------- sample run
const app = mkdtempSync(path.join(tmpdir(), "ward-site-app-"));
cpSync(path.join(repo, "fixtures/example-app"), app, {
  recursive: true,
  filter: (s) => !/[/\\](build|\.ward)([/\\]|$)/.test(s),
});
mkdirSync(path.join(app, ".ward"), { recursive: true });
writeFileSync(path.join(app, ".ward/fills.json"), '{"fills":[]}');
const run = await writeReportTool.handler({ projectRoot: app });
if (run.isError) throw new Error("sample run failed");
const summary = run.structuredContent.summary;
const report = JSON.parse(
  readFileSync(path.join(app, ".ward/report.json"), "utf8"),
);
const reportHtml = readFileSync(path.join(app, ".ward/report.html"), "utf8");

// The demo's later steps, on the same app: decisions as /ward:review
// saves them, the review page, and the rerun summary.
const rep = await import(path.join(repo, "packages/report/dist/index.js"));
const { sourceLinks } = await import(
  path.join(repo, "packages/mcp/dist/write-report-tool.js")
);
const { knowledgeBase } = await import(
  path.join(repo, "packages/mcp/dist/knowledge.js")
);
const DEMO_DECISIONS = [
  { check: "MASTG-TEST-0226", decision: "fix" },
  { check: "MASTG-TEST-0227", decision: "fix" },
  { check: "MASTG-TEST-0272", decision: "fix" },
  {
    check: "MASTG-TEST-0355",
    decision: "accept",
    reason: "Read-only provider for our own sync module; reviewed by hand.",
  },
  { check: "MASWE-0042", decision: "skip" },
];
const { decisions, problems } = rep.applyDecisions(
  report,
  rep.emptyDecisions(),
  DEMO_DECISIONS,
  "2026-11-29T10:00:00.000Z",
);
if (problems.length > 0)
  throw new Error(`demo decisions refused: ${JSON.stringify(problems)}`);
const decisionsJson = `${JSON.stringify(decisions, null, 2)}\n`;
const reviewHtml = rep
  .renderHtml(report, {
    links: sourceLinks(report, knowledgeBase()),
    triage: rep.triage(report, decisions),
    review: {
      action: "#",
      message: `Saved ${String(DEMO_DECISIONS.length)} decisions.`,
    },
  })
  .replace(
    '<button type="submit">',
    '<button type="button" disabled title="Saving is off in this demo">',
  );
writeFileSync(path.join(app, ".ward/decisions.json"), decisionsJson);
const rerun = await writeReportTool.handler({ projectRoot: app });
if (rerun.isError) throw new Error("demo rerun failed");
const rerunSummary = rerun.structuredContent.summary;
rmSync(app, { recursive: true, force: true });

// ---------------------------------------------------------------- layout
const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor"/><path d="M7 10.5l3.6 11 4.4-8.5 4.4 8.5" fill="none" stroke="var(--bg)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path class="tick" d="M19.4 21.5 25.5 7" stroke-width="3.2" stroke-linecap="round"/></svg>`;
const GH_ICON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`;
const COPY = `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M11 5V3.5A1.5 1.5 0 009.5 2h-6A1.5 1.5 0 002 3.5v6A1.5 1.5 0 003.5 11H5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
const ARROW = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const NO = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M3.5 12.5l9-9" stroke="currentColor" stroke-width="1.4"/></svg>`;
const SEARCH = `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m11 11 3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

const NAV = [
  ["demo/", "Demo", "opt"],
  ["install/", "Install"],
  ["sample-report/", "Sample report"],
  ["eval/", "Eval"],
  ["search/", "Search", "opt"],
];

function page({
  title,
  description,
  here,
  body,
  depth = 0,
  scripts = "",
  frame = false,
}) {
  const up = depth === 0 ? "./" : "../".repeat(depth);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b0d12" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${up}favicon.ico?v=2" sizes="32x32">
<link rel="icon" href="${up}assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}apple-touch-icon.png?v=2">
<link rel="preload" href="${up}assets/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/site.css">
</head>
<body${frame ? ' class="framed"' : ""}>
<header class="nav"><div class="wrap">
  <a class="brand" href="${up}">${LOGO}Ward</a>
  <nav aria-label="Main"><ul>${NAV.map(([href, label, cls]) => `<li${cls ? ` class="${cls}"` : ""}><a href="${up}${href}"${here === href ? ' aria-current="page"' : ""}>${label}</a></li>`).join("")}</ul></nav>
  <a class="gh" href="${GH}">${GH_ICON}<span>GitHub</span></a>
</div></header>
${body}
${
  frame
    ? ""
    : `<footer class="foot"><div class="wrap">
  <div>
    <p>Ward ${esc(VERSION)} · MIT · by <a href="https://rukavina.app">Ivan Karlo Rukavina</a></p>
    <p>Check IDs, titles and texts are from OWASP MASVS, MASTG and MASWE (CC BY-SA 4.0). Ward is an independent project, not affiliated with or endorsed by OWASP.</p>
  </div>
  <ul><li><a href="${up}install/">Install</a></li><li><a href="${up}sample-report/">Sample report</a></li><li><a href="${up}eval/">Eval</a></li><li><a href="${up}search/">Search</a></li><li><a href="${GH}">GitHub</a></li></ul>
</div></footer>`
}
${scripts}
</body>
</html>
`;
}

const cmdBlock = (text) =>
  `<div class="cmd"><code>${text
    .split(" ")
    .map((w) => `<span>${esc(w)}</span>`)
    .join(" ")}</code>${copyBtn(text)}</div>`;
const copyBtn = (text) =>
  `<button class="copy" type="button" data-copy="${esc(text)}">${COPY}<span>Copy</span></button>`;
const COPY_JS = `<script src="assets/copy.js" defer></script>`;

// ---------------------------------------------------------------- verdicts
const ORDER = [
  "FAIL",
  "pending",
  "MANUAL",
  "NEEDS DYNAMIC",
  "NO FINDING",
  "N/A",
];
const LABEL = {
  FAIL: "FAIL",
  pending: "To review",
  MANUAL: "Manual",
  "NEEDS DYNAMIC": "Needs a running app",
  "NO FINDING": "No finding",
  "N/A": "N/A",
};
const SLUG = {
  FAIL: "fail",
  pending: "review",
  MANUAL: "manual",
  "NEEDS DYNAMIC": "dynamic",
  "NO FINDING": "nofinding",
  "N/A": "na",
};
const pill = (v) => `<span class="pill v-${SLUG[v]}">${LABEL[v]}</span>`;
const counts = report.counts.checks;
const present = ORDER.filter((v) => (counts[v] ?? 0) > 0);
const total = present.reduce((a, v) => a + counts[v], 0);

// ---------------------------------------------------------------- landing
const allChecks = report.controls.flatMap((c) => c.checks);
const fails = [];
const seen = new Set();
for (const t of allChecks) {
  if (t.verdict !== "FAIL" || t.hardening || seen.has(t.id)) continue;
  seen.add(t.id);
  fails.push(t);
}
const findingCount = new Set(
  fails.flatMap((t) =>
    t.evidence[0] ? [`${t.evidence[0].file}:${t.evidence[0].line}`] : [],
  ),
).size;
const debuggable = fails.find((t) => t.id === "MASTG-TEST-0226") ?? fails[0];
const shotRows = [
  allChecks.find((t) => t.verdict === "NO FINDING"),
  allChecks.find((t) => t.verdict === "NEEDS DYNAMIC"),
  allChecks.find((t) => t.verdict === null),
].filter(Boolean);
const ev = debuggable.evidence[0];
const shot = `<figure style="margin:0">
<div class="shot" aria-label="Excerpt of the sample report">
  <div class="shot-bar"><i></i><i></i><i></i><span>.ward/report.html</span></div>
  <div class="shot-body">
    <p class="st">Pre-publish check</p>
    <p class="meta">All MASVS groups · ${report.controls.length} controls · ${total} checks</p>
    <div class="vbar" aria-hidden="true">${present.map((v) => `<span class="s-${SLUG[v]}" style="flex-grow:${counts[v]}"></span>`).join("")}</div>
    <ul class="legend">${present.map((v) => `<li><i class="s-${SLUG[v]}"></i><b>${counts[v]}</b> ${LABEL[v]}</li>`).join("")}</ul>
    <article class="finding">
      <header>${pill("FAIL")}<code>${esc(ev.file)}:${ev.line}</code></header>
      <div class="in"><span class="id">${esc(debuggable.id)}</span> ${esc(debuggable.title)}<p>${esc(debuggable.reason)}</p></div>
    </article>
    <ul class="rows">${shotRows.map((t) => `<li>${pill(t.verdict ?? "pending")}<span><span class="id">${esc(t.id)}</span>${esc(t.title)}</span></li>`).join("")}</ul>
  </div>
  <div class="shot-fade"></div>
</div>
<figcaption class="caption">From the <a href="sample-report/">sample report</a> of Ward's example app, which has planted issues. Real output, nothing edited.</figcaption>
</figure>`;

// Terminal: the real summary, lightly coloured.
// The home page shows a short excerpt of the real summary: the header,
// three findings, what wasn't checked and the citation check. The demo
// page has the whole output.
const sumLines = summary.split("\n");
const failAt = sumLines.indexOf("FAIL (by finding)");
const failLines = [];
for (let i = failAt + 1; sumLines[i]?.startsWith("  "); i++)
  failLines.push(sumLines[i]);
const shown = [...failLines].sort((a, b) => a.length - b.length).slice(0, 3);
const notAt = sumLines.indexOf("Not checked");
const citation = sumLines.find((l) => l.startsWith("Citation check"));
if (failAt < 0 || notAt < 0 || !citation || shown.length === 0)
  throw new Error("home terminal: summary format changed");
const term = [
  `<span class="h">${esc(sumLines[0])}</span>`,
  "",
  `<span class="f">FAIL (by finding)</span>`,
  ...shown.map(esc),
  `<span class="p">  … ${String(failLines.length - shown.length)} more</span>`,
  "",
  `<span class="h">Not checked</span>`,
  esc(sumLines[notAt + 1]),
  "",
  `<span class="h">${esc(citation)}</span>`,
].join("\n");

const indexBody = `<main>
<div class="wrap hero">
  <div>
    <h1>Every control accounted for. Every finding&nbsp;cited.</h1>
    <p class="lede">Ward is a pre-publish check for Android apps that runs inside Claude Code. It checks your app against OWASP MASVS with plain code, cites file:line for every finding, and says plainly what it couldn't check.</p>
    ${cmdBlock(INSTALL)}
    <p class="after"><a href="demo/">See a real run →</a><span>Free, local, no API key.</span></p>
  </div>
  ${shot}
</div>

<section class="band tint" id="run"><div class="wrap">
  <h2>One command in your project. A report you can hand to an auditor.</h2>
  <p class="sub">From the real output of <code>/ward:check</code> on the example app (<a href="demo/">all of it in the demo</a>). Ward reads the facts that have exact answers, and leaves the rest marked for you.</p>
  <div class="run">
    <pre class="term" aria-label="Output of /ward:check"><span class="p">&gt; /ward:check</span>\n\n${term}</pre>
    <ol class="steps">
      <li><h3><code>/ward:check</code></h3><p>Analyzers read the merged manifest, network security config, build config, dependencies (against OSV) and what must exist. The report lands in <code>.ward/</code> as JSON and HTML.</p></li>
      <li><h3><code>/ward:review</code></h3><p>Opens the report in your browser, served only on your machine. Mark each item fix, accept (with a reason) or skip. Decisions go to <code>.ward/decisions.json</code>, so your team sees them in the PR.</p></li>
      <li><h3><code>/ward:fix</code></h3><p>Your agent fixes only what you marked fix, one item at a time, then reruns the check. Reruns show only what is new or changed.</p></li>
    </ol>
  </div>
</div></section>

<section class="band" id="verdicts"><div class="wrap">
  <h2>Verdicts that say what they mean.</h2>
  <p class="sub">Your agent already finds most textbook bugs. What it can't do is show which controls it never checked. Ward puts every control in scope under one of these, so nothing is silently skipped.</p>
  <table class="verdicts">
    <tr><td>${pill("FAIL")}</td><td>Ward found the problem in your code.</td><td>With file:line and the cited rule.</td></tr>
    <tr><td>${pill("NO FINDING")}</td><td>Ward's check ran and found nothing.</td><td>Lists the files it read. Not a promise the app is safe.</td></tr>
    <tr><td>${pill("MANUAL")}</td><td>A person has to judge this one.</td><td>Ward shows what it found to look at.</td></tr>
    <tr><td>${pill("NEEDS DYNAMIC")}</td><td>Only a running app can show it.</td><td>Names the MASTG test to run.</td></tr>
    <tr><td>${pill("pending")}</td><td>Ward has no plain-code check for it yet.</td><td>You review it, with the OWASP text one click away.</td></tr>
    <tr><td>${pill("N/A")}</td><td>Doesn't apply to this app.</td><td>With the reason.</td></tr>
  </table>
  <ul class="never"><li>${NO}Never "PASS"</li><li>${NO}No overall score</li><li>${NO}No "ready to publish" badge</li></ul>
</div></section>

<section class="band tint" id="numbers"><div class="wrap">
  <h2>Measured, and published when it's unflattering.</h2>
  <p class="sub">Ward is tested on an example app with planted issues and on 20 real security fixes from open-source Android apps, checked out at the commit before the fix.</p>
  <div class="nums">
    <div class="num"><b>5 <small>of 20</small></b><p>real security fixes where Ward's free check flags the bug as FAIL.</p><span class="c">Three of its checks were written after studying three of these cases, so this number flatters Ward.</span></div>
    <div class="num"><b>0 <small>of 516</small></b><p>citations pointing at the wrong OWASP entry, file or line.</p><span class="c">Every ID, file:line and quote is checked before the report is written.</span></div>
    <div class="num"><b>0</b><p>false alarms on decoys: planted code that looks risky but is fine.</p><span class="c">Same 20 cases, plain code, no LLM, about 27 seconds for all of them.</span></div>
  </div>
  <p class="more"><a href="eval/">How it's measured, case by case →</a></p>
</div></section>

<section class="band" id="private"><div class="wrap">
  <h2>Runs on your machine. Costs nothing to run.</h2>
  <p class="sub">Ward is a local Claude Code plugin: an MCP server, three skills and plain-code analyzers.</p>
  <div class="facts">
    <div><h3>No LLM calls of its own</h3><p>Your agent does any reasoning on your own plan. Ward's checks are deterministic code, so the same app gives the same report.</p></div>
    <div><h3>Your code stays put</h3><p>The only network call is the OSV advisory download for dependency checks, cached for 24 hours.</p></div>
    <div><h3>Decisions live in your repo</h3><p><code>.ward/decisions.json</code> is plain JSON you commit. A decision reopens only when its evidence changes, not when code moves lines.</p></div>
    <div><h3>Cited from OWASP</h3><p>MASVS v2.1, MASTG v2.0 and MASWE, pinned to exact commits. Every ID links to its source text. <a href="search/">Search them here</a>.</p></div>
  </div>
</div></section>

<section class="close"><div class="wrap">
  <h2>Check your app before it ships.</h2>
  <div class="row"><a class="btn btn-primary" href="install/">Install in two minutes ${ARROW}</a><a class="btn btn-ghost" href="sample-report/">Open the sample report</a></div>
</div></section>
</main>`;

// ---------------------------------------------------------------- install
const installBody = `<main class="page"><div class="wrap narrow">
<h1>Install Ward</h1>
<p class="lede">About two minutes. You need Claude Code and Node 26 on your PATH.</p>
<ol class="how">
  <li><h2>Add the plugin</h2><p>In Claude Code:</p>${cmdBlock(INSTALL)}<p>On older Claude Code versions, two commands:</p>${cmdBlock("/plugin marketplace add rukavina-git/Ward")}${cmdBlock("/plugin install ward@ward")}<p>Then restart Claude Code.</p></li>
  <li><h2>Run the check</h2><p>Open your Android project (the folder with <code>settings.gradle</code> or <code>settings.gradle.kts</code>) and run:</p>${cmdBlock("/ward:check")}<p>You can also ask "is this app ready to publish?". It takes seconds, prints a one-screen summary and writes <code>.ward/report.json</code> and <code>.ward/report.html</code>.</p></li>
  <li><h2>Triage in the browser</h2>${cmdBlock("/ward:review")}<p>Opens the report on a local address with a one-time link. Mark items fix, accept (needs a reason) or skip, then save. Commit <code>.ward/decisions.json</code>; everything else in <code>.ward/</code> is ignored by its own <code>.gitignore</code>.</p></li>
  <li><h2>Fix what you marked</h2>${cmdBlock("/ward:fix")}<p>Your agent works through the items marked fix, one at a time, and reruns the check.</p></li>
</ol>
<div class="callout"><b>For the best manifest evidence,</b> build the app once (<code>./gradlew assembleRelease</code> or any variant) before checking. Ward then reads the merged manifest and points each finding at the source line that caused it.</div>
<h2>What it reads and writes</h2>
<ul>
  <li>Reads your project files. It never runs Gradle or your app.</li>
  <li>Writes only inside <code>.ward/</code> in your project.</li>
  <li>Downloads OSV advisories for Maven (<code>osv-vulnerabilities.storage.googleapis.com</code>), cached for 24 hours. Nothing else leaves your machine.</li>
</ul>
<h2>What it checks today</h2>
<p>Ward 1.0 covers security: OWASP MASVS v2.1 and MASTG v2.0, with plain-code checks for the manifest, network security config, build config, dependencies, FileProvider paths, WebView debugging and things that must exist (like account deletion). Every other check is listed "to review" with its OWASP text. Privacy and GDPR, and focused agent checks, are planned for 2.0.</p>
<h2>Remove it</h2>
<pre><code>/plugin uninstall ward</code></pre><p>Then delete <code>.ward/</code> from your project if you don't want the decisions.</p>
</div></main>`;

// ---------------------------------------------------------------- eval
const md = (p) => readFileSync(path.join(repo, p), "utf8");
function tableRows(text, header) {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => l.startsWith(header));
  if (at < 0) throw new Error(`table not found: ${header}`);
  const rows = [];
  for (const l of lines.slice(at + 2)) {
    if (!l.startsWith("|")) break;
    rows.push(
      l
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim()),
    );
  }
  return rows;
}
const a10 = md("evals/results/held-out/analyzers-0.17.md");
const metric = (name) =>
  tableRows(a10, "| Metric | Result").find((r) => r[0].startsWith(name))?.[1] ??
  "?";
const shortOf = (m) => m.replace(/ \(.*$/, "");
const keyCases = new Map(
  ["held-out.json", "held-out-2.json"].flatMap((f) =>
    JSON.parse(md(`evals/answer-keys/${f}`)).cases.map((c) => [c.id, c]),
  ),
);
const runDirs = readdirSync(path.join(repo, "evals/results/held-out"));
const traceOf = (id) =>
  runDirs
    .filter((d) => d.startsWith("2") && d.includes(`-analyzers-${id}-t`))
    .sort()
    .at(-1);
const v2 = md("evals/results/held-out/ward-check-v2.md");
const caseRows = tableRows(a10, "| Case | Kind | Result");
const agentResult = new Map(
  tableRows(v2, "| Case | Kind | Result").map((r) => [r[0], r[2]]),
);
const resCell = (r) =>
  `<td class="${r.startsWith("found (strict") ? "res-found" : r.startsWith("found") ? "res-lenient" : "res-missed"}">${esc(r)}</td>`;

const evalBody = `<main class="page"><div class="wrap">
<div class="narrow" style="max-width:760px">
<h1>How Ward is measured</h1>
<p class="lede">Every number here comes from a run in the repository, with its raw data. Results that look bad for Ward stay in.</p>
<ul class="toc"><li><a href="#held-out">Real security fixes</a></li><li><a href="#example">Example app</a></li><li><a href="#search">Search</a></li><li><a href="#limits">Limits</a></li></ul>
<h2 id="held-out">Real security fixes (held-out set)</h2>
<p>20 security fixes from open-source Android apps. Each app is checked out at the commit just before its fix, and Ward runs on it. <b>Strict</b> means Ward marks the fixed problem FAIL. <b>Lenient</b> means a finding near the fixed code describes the problem, with any verdict. Decoys are planted look-alikes: code that seems risky but is fine.</p>
<table class="tbl">
  <tr><th></th><th>Ward 1.0 free check</th><th>Agent hunts (2.0 baseline)</th></tr>
  <tr><td>Found, strict</td><td>${esc(shortOf(metric("Found (strict")))}</td><td>5 of 20</td></tr>
  <tr><td>Found, lenient</td><td>${esc(shortOf(metric("Found (lenient")))}</td><td>8 of 20</td></tr>
  <tr><td>Decoys flagged</td><td>${esc(metric("Decoys flagged"))}</td><td>0</td></tr>
  <tr><td>Wrong citations</td><td>${esc(shortOf(metric("Wrong citations")))}</td><td>0 of 809</td></tr>
  <tr><td>Time and cost, all 20</td><td>under 30 s, $0</td><td>over 2 h, $46 API-equivalent</td></tr>
</table>
<div class="callout"><b>Read the 5 of 20 with care.</b> Ward's last three checks (version variables in build files, FileProvider paths, WebView debugging) were written after studying cases HO-10, HO-20 and HO-24, so those three go up by construction. Eight cases nobody has looked at are kept for a fair test. With 20 cases, a found rate is uncertain by about ±22 points.</div>
<p>Why the agent isn't in 1.0: it found the same number of real bugs strictly, at about $2.40 and 7 minutes a check. Ward 2.0 brings it back only if focused hunts find at least 2 of those 8 unseen cases beyond the free check, with no wrong citations.</p>
</div>
<div class="scroll"><table class="tbl cases" style="min-width:860px">
  <tr><th>Case</th><th>The fixed problem</th><th>Kind</th><th>Ward 1.0 free check</th><th>Agent (2.0 baseline)</th><th class="r">Trace</th></tr>
  ${caseRows
    .map((r) => {
      const k = keyCases.get(r[0]);
      const repoName = k ? k.repo.replace("https://github.com/", "") : "";
      const trace = traceOf(r[0]);
      return `<tr><td><code>${esc(r[0])}</code></td><td>${k ? `${esc(k.title)}<br><a class="sm" href="${esc(k.repo)}/commit/${esc(k.fix)}">${esc(repoName)} fix ${esc(k.fix.slice(0, 7))}</a>` : ""}</td><td>${esc(r[1])}</td>${resCell(r[2])}${resCell(agentResult.get(r[0]) ?? "-")}<td class="r">${trace ? `<a href="${GH}/tree/develop/evals/results/held-out/${esc(trace)}">${esc(r[3])} findings</a>` : "-"}</td></tr>`;
    })
    .join("\n  ")}
</table></div>
<div class="narrow" style="max-width:760px">
<p>Raw data: <a href="${GH}/tree/develop/evals/results/held-out">evals/results/held-out</a>. Each trace is the run folder: <code>findings.json</code> (what Ward reported, with file:line) and <code>grades.json</code> (how each finding was scored). Labels were set by Claude; the caveats are in the measurements log. Full transcripts of the agent runs stay local.</p>

<h2 id="example">Example app with planted issues</h2>
<p>A small Android app with 23 planted issues, and a clean twin without them. This was the starting point: Claude Code alone already found 21.7 of 23 on average (3 runs, precision 97%), and adding a plain MASVS checklist skill or OWASP's own skills changed nothing measurable. That is why Ward doesn't try to find more bugs. It aims at a report you can trust: a verdict for every control, exact facts, and a plain list of what wasn't checked.</p>
<p>On the same app, Ward 1.0's free check flags ${findingCount} problems as FAIL with file:line (${counts.FAIL} failing checks). Each is a planted issue, ${findingCount} of the 23; no decoy is marked FAIL, and the clean twin gets no FAIL at all. Every other check gets a status: no finding, manual, needs a running app, to review or N/A. <a href="../sample-report/">Open that report</a>.</p>

<h2 id="search">Search over OWASP sources</h2>
<p>80 developer questions with known right answers. Ward's tuned keyword search (BM25) puts the right MASVS, MASTG or MASWE entry in the top 5 for 93.8% of them (MRR 0.811). Adding vector search raised that only to 96.3%, so Ward ships keyword search alone. No search could tell "nothing relevant" questions apart. <a href="../search/">Try it</a>.</p>

<h2 id="limits">Limits</h2>
<ul>
  <li>20 cases, one run each, one model (Sonnet 5.5) for the agent arm.</li>
  <li>Plain-code checks see config, dependencies and a few code patterns. Most code-level bugs (8 of the 20 cases) need a person or a running app.</li>
  <li>Ward never runs your app. Dynamic checks are listed with the MASTG test to run.</li>
</ul>
<p>The full log of every measurement is in <a href="${GH}/blob/develop/docs/measurements.md">docs/measurements.md</a>.</p>
</div>
</div></main>`;

// ---------------------------------------------------------------- demo
const termOf = (cmd, text) =>
  `<pre class="term"><span class="p">&gt; ${esc(cmd)}</span>\n\n${text}</pre>`;
const demoDecisions = JSON.parse(decisionsJson);
const decisionsExcerpt = JSON.stringify(
  {
    schema: demoDecisions.schema,
    decisions: demoDecisions.decisions.filter((d) =>
      ["MASTG-TEST-0226", "MASTG-TEST-0355"].includes(d.check),
    ),
  },
  null,
  2,
);
const rerunLines = rerunSummary.split("\n");
const decidedAt = rerunLines.findIndex((l) => /^Decided:/.test(l));
const rerunTop = rerunLines
  .slice(0, decidedAt >= 0 ? decidedAt + 1 : 6)
  .map((l) =>
    /^Decided:/.test(l) ? `<span class="h">${esc(l)}</span>` : esc(l),
  )
  .join("\n");
// Shot sizes come from the PNGs (taken at 2x by site/shots.mjs).
const shotSize = (file) => {
  const png = readFileSync(path.join(src, "demo", file));
  return `width="${Math.round(png.readUInt32BE(16) / 2)}" height="${Math.round(png.readUInt32BE(20) / 2)}"`;
};
const shotImg = (name, alt) => {
  const f = (scheme, sm = "") => `${name}-${scheme}${sm}.png`;
  const source = (media, file) =>
    `<source media="${media}" srcset="../assets/demo/${file}" ${shotSize(file)}>`;
  return `<picture>${source("(max-width: 600px) and (prefers-color-scheme: dark)", f("dark", "-sm"))}${source("(max-width: 600px)", f("light", "-sm"))}${source("(prefers-color-scheme: dark)", f("dark"))}<img src="../assets/demo/${f("light")}" alt="${esc(alt)}" ${shotSize(f("light"))} decoding="async"></picture>`;
};
const CHEV = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SLIDES = [
  {
    short: "Check",
    title: "Run <code>/ward:check</code>",
    text: "In your Android project, in Claude Code. Ward's analyzers read the merged manifest, network config, build files and dependencies. Seconds, and no AI calls of Ward's own. Your agent shows this summary.",
    media: termOf(
      "/ward:check",
      term.replace(
        new RegExp(
          `^(\\s*)(${esc(ev.file)}:${ev.line}\\s+${debuggable.id})$`,
          "m",
        ),
        '$1<span class="mark">$2</span>',
      ),
    ),
    kind: "term",
  },
  {
    short: "Report",
    title: "Every control gets a status",
    text: `The report opens in your browser. ${total} checks across all MASVS groups, each one FAIL, to review, manual, needs a running app, no finding or N/A. Nothing is silently skipped, and nothing says PASS.`,
    media: shotImg(
      "overview",
      "Report header: verdict bar and counts per status, and the note that NO FINDING is not a pass",
    ),
  },
  {
    short: "Finding",
    title: "A finding you can check",
    text: `Follow one finding through the run: <code>${esc(debuggable.id)}</code>. The release build is debuggable. Ward gives the file and line, the line it read, and the OWASP test it fails; the ID links to the OWASP text.`,
    media: shotImg(
      "finding",
      `FAIL card: ${debuggable.id} at ${ev.file}:${ev.line}`,
    ),
  },
  {
    short: "Not checked",
    title: "What Ward didn't check, said plainly",
    text: "Where Ward has no plain-code check, the check is marked to review or manual, with the OWASP text one click away. That list is the part an agent's own review never shows you.",
    media: shotImg(
      "not-checked",
      "A control with five checks to review and one manual check",
    ),
  },
  {
    short: "Fix",
    title: "Decide: fix",
    text: "<code>/ward:review</code> serves the same report on your machine with a decision on each open item. This one gets Fix.",
    media: shotImg("decide", `Review page: ${debuggable.id} with Fix selected`),
  },
  {
    short: "Accept",
    title: "Or accept, with a reason",
    text: "An exported content provider may be public on purpose. Accept needs a written reason, so the call is on record for your team and your auditor.",
    media: shotImg(
      "accept",
      "Review page: MASTG-TEST-0355 accepted with a reason",
    ),
  },
  {
    short: "Decisions",
    title: "Decisions you commit",
    text: "Decisions go to <code>.ward/decisions.json</code>, so they show up in the pull request. Each stores a fingerprint of the evidence: moving code keeps the decision, changed evidence reopens it. (2 of the 5 decisions in this run.)",
    media: `<pre class="term json"><span class="p">.ward/decisions.json</span>\n\n${esc(decisionsExcerpt)}</pre>`,
    kind: "term",
  },
  {
    short: "Rerun",
    title: "<code>/ward:fix</code>, then check again",
    text: "Your agent fixes only what you marked fix, one item at a time, and reruns the check. The fixing is your agent's work, not Ward's, and isn't part of Ward's eval. The rerun counts your decisions:",
    media: termOf("/ward:check", rerunTop),
    kind: "term",
  },
];
const demoBody = `<main class="page"><div class="wrap">
<div class="narrow" style="max-width:760px">
<h1>A real run, step by step</h1>
<p class="lede">Ward on its example app, an Android app with planted issues. Every screen and output below comes from this site's build, made by Ward ${esc(VERSION)}. Nothing is mocked or edited.</p>
</div>
<section class="tour" aria-roledescription="carousel" aria-label="Demo in ${SLIDES.length} steps">
  <div class="tour-box">
    <div class="tour-head">
      <button type="button" class="tour-arrow prev" aria-label="Previous step" disabled>${CHEV}</button>
      <ol class="tour-steps">${SLIDES.map((s, i) => `<li><a href="#step-${i + 1}"${i === 0 ? ' aria-current="step"' : ""}><span class="seg"></span><span class="lbl">${s.short}</span></a></li>`).join("")}</ol>
      <button type="button" class="tour-arrow next" aria-label="Next step">${CHEV}</button>
    </div>
    <ol class="track" tabindex="0" aria-label="Steps; arrow keys move between them">
${SLIDES.map(
  (
    s,
    i,
  ) => `    <li class="slide${s.kind ? ` is-${s.kind}` : ""}" id="step-${i + 1}" aria-roledescription="slide" aria-label="Step ${i + 1} of ${SLIDES.length}">
      <div class="cap"><h2>${s.title}</h2><p>${s.text}</p></div>
      <div class="media">${s.media}</div>
    </li>`,
).join("\n")}
    </ol>
  </div>
  <p class="sr" aria-live="polite"></p>
</section>
<div class="after-demo">
  <a class="btn btn-primary" href="../install/">Run it on your app ${ARROW}</a>
  <p>Want the whole thing? The <a href="../sample-report/">full sample report</a> and the <a href="review/">review page</a> from this run. To reproduce it, run <code>/ward:check</code> in <a href="${GH}/tree/main/fixtures/example-app">fixtures/example-app</a>.</p>
</div>
</div></main>`;

// ---------------------------------------------------------------- search
const searchBody = `<main class="page"><div class="wrap">
<h1>Search OWASP MASVS, MASTG and MASWE</h1>
<p class="lede">The same search Ward's tools use, running in your browser. No server, no AI: keyword matching (BM25) over ${"{N}"} passages from the pinned OWASP sources.</p>
<form class="sbox" role="search"><label for="q" class="sr" style="position:absolute;left:-9999px">Search</label>${SEARCH}<input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="e.g. cleartext traffic, MASTG-TEST-0226, backup"></form>
<div class="chips" aria-label="Examples"><button type="button">android:debuggable</button><button type="button">certificate pinning</button><button type="button">MASVS-STORAGE-1</button><button type="button">exported content provider</button><button type="button">WebView JavaScript</button></div>
<p class="status" id="status" role="status" aria-live="polite">Loading the index…</p>
<ol class="results" id="results"></ol>
</div></main>`;

// ---------------------------------------------------------------- search data
const { loadIndex } = await import(
  path.join(repo, "packages/core/dist/index.js")
);
const index = loadIndex();
const records = index.records.map((r) => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  url: r.source.url,
}));
const chunks = index.chunks
  .filter((c) => c.status !== "placeholder")
  .map((c) => ({
    id: c.id,
    record: c.record,
    kind: c.kind,
    status: c.status,
    section: c.section,
    text: c.text,
    url: c.url,
  }));

// ---------------------------------------------------------------- write
rmSync(out, { recursive: true, force: true });
const write = (rel, text) => {
  const p = path.join(out, rel);
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, text);
};
write(
  "index.html",
  page({
    title: "Ward: pre-publish check for Android apps",
    description:
      "A Claude Code plugin that accounts for every OWASP MASVS control and cites file:line for every finding. Local, free, no LLM calls of its own.",
    here: "",
    body: indexBody,
    scripts: COPY_JS,
  }),
);
write(
  "install/index.html",
  page({
    title: "Install Ward",
    description: "Add Ward to Claude Code and run your first check.",
    here: "install/",
    body: installBody,
    depth: 1,
    scripts: '<script src="../assets/copy.js" defer></script>',
  }),
);
write(
  "eval/index.html",
  page({
    title: "How Ward is measured",
    description:
      "Ward's eval: 20 real security fixes, an example app, search quality.",
    here: "eval/",
    body: evalBody,
    depth: 1,
  }),
);
write(
  "search/index.html",
  page({
    title: "Search OWASP MASVS, MASTG and MASWE",
    description: "Keyword search over the OWASP mobile sources Ward cites.",
    here: "search/",
    body: searchBody.replace("{N}", chunks.length.toLocaleString("en")),
    depth: 1,
    scripts: `<script type="module" src="../assets/search-page.js"></script>`,
  }),
);
// Report pages are Ward's own HTML, unchanged, plus a bar back to the
// site and the favicon (the report's CSP gets img-src 'self' for it).
// Report pages are Ward's own self-contained HTML under its own CSP, so
// they can't take the site's stylesheet. The site shows them in a frame
// under its normal header; the framed copy drops the report's own app bar
// (the site header already says Ward) and opens outside links in the tab.
function framed(html, note) {
  const bar = `<p style="margin:0;padding:10px 16px;font:500 13px/1.4 ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--muted);background:var(--surface);border-bottom:1px solid var(--line)">${esc(note)}</p>`;
  const out = html
    .replace("default-src 'none';", "default-src 'none'; img-src 'self';")
    .replace(/<div class="appbar">[\s\S]*?<\/div>\n/, "")
    .replace(/<a href="(https?:[^"]*)"/g, '<a href="$1" target="_top"')
    .replace(/<body([^>]*)>/, `<body$1>\n${bar}`);
  if (out.includes('class="appbar"') || !out.includes(esc(note)))
    throw new Error("report page: framing failed");
  return out;
}
const frameBody = (src, title) =>
  `<main class="report-frame"><iframe src="${src}" title="${esc(title)}"></iframe></main>`;
write(
  "sample-report/report.html",
  framed(reportHtml, `Example app, real output · Ward ${VERSION}`),
);
write(
  "sample-report/index.html",
  page({
    title: "Ward sample report",
    description:
      "Ward's real report on its example app: every MASVS control with a status.",
    here: "sample-report/",
    body: frameBody("report.html", "Sample report"),
    depth: 1,
    frame: true,
  }),
);
write(
  "demo/review/page.html",
  framed(reviewHtml, "Review page demo · example app · saving is off"),
);
write(
  "demo/review/index.html",
  page({
    title: "Ward review page demo",
    description:
      "Ward's review page: mark each finding fix, accept with a reason, or skip.",
    here: "demo/",
    body: frameBody("page.html", "Review page demo"),
    depth: 2,
    frame: true,
  }),
);
write(
  "demo/index.html",
  page({
    title: "Ward demo: a real run",
    description:
      "Ward's check, report, review and decisions on its example app, step by step.",
    here: "demo/",
    body: demoBody,
    depth: 1,
    scripts: '<script src="../assets/slides.js" defer></script>',
  }),
);
// What the demo screenshots show (site/shots.mjs copies this next to
// them). If Ward's output changes, the build says the shots are stale.
const shotsSource = `${JSON.stringify(
  {
    counts,
    finding: {
      id: debuggable.id,
      reason: debuggable.reason,
      file: ev.file,
      line: ev.line,
    },
    decisions: DEMO_DECISIONS,
  },
  null,
  2,
)}\n`;
write("demo/shots-source.json", shotsSource);
const shotsFile = path.join(src, "demo/shots.json");
if (!existsSync(shotsFile) || readFileSync(shotsFile, "utf8") !== shotsSource)
  console.warn(
    "warning: demo screenshots are stale; run `npm run site:build && npm run site:shots`",
  );
write("assets/search-data.json", JSON.stringify({ records, chunks }));
for (const f of [
  "site.css",
  "icon.svg",
  "search-page.js",
  "copy.js",
  "slides.js",
])
  copyFileSync(path.join(src, f), path.join(out, "assets", f));
cpSync(path.join(src, "fonts"), path.join(out, "assets/fonts"), {
  recursive: true,
});
mkdirSync(path.join(out, "assets/core"), { recursive: true });
for (const f of ["search.js", "bm25.js", "tokenize.js"])
  copyFileSync(
    path.join(repo, "packages/core/dist", f),
    path.join(out, "assets/core", f),
  );
mkdirSync(path.join(out, "assets/demo"), { recursive: true });
for (const f of readdirSync(path.join(src, "demo")))
  if (f.endsWith(".png"))
    copyFileSync(path.join(src, "demo", f), path.join(out, "assets/demo", f));
for (const f of ["favicon.ico", "apple-touch-icon.png"])
  copyFileSync(path.join(src, f), path.join(out, f));
console.log(`site built: ${path.relative(repo, out)}`);
