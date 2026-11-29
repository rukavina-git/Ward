---
version: 1
slug: "site-index-html"
primary_target: "site/index.html"
related_targets: ["packages/report/src/html.ts"]
---

# Ward site + report

Scope: site/ (landing, install, sample report, eval, search) is Persuade for the landing and Read for install/eval/search; the report (.ward/report.html, packages/report/src/html.ts) is Operate. One system for both.

Audience: hiring managers (1-3 minutes, install nothing) and Android developers using Claude Code. Action: install the plugin; for managers, open the sample report and the eval.

Proof: a real report of fixtures/example-app, the real summary text, measured numbers from docs/measurements.md (including unflattering ones). No invented claims, customers or badges. Never "PASS", no score, no "ready".

## Direction contract

THESIS: The developer-tool standard (canon), executed with care: Ward reads like Linear, Vercel or Biome docs. It refuses the security-vendor look (shields, dark hacker neon, scary red).
OWN-WORLD: White ground, ink #0b0d12, one cobalt accent for actions and links. Neutral greys tinted cool. Verdict colours are the only other hues and mean the same everywhere: FAIL red, to review amber, manual slate, needs dynamic violet, no finding green, N/A grey. Geist for text and display, Geist Mono for code, file:line and IDs only. Hairline borders, 8px radius, no shadows except one soft one on the report preview.
STORY: Visitors see that Ward gives every control a verdict with evidence, see a real report, see the measured numbers, and install it in two commands.
FIRST VIEWPORT: Left: headline "Every control gets a verdict, with evidence.", one line of subcopy, the install command block with a copy button, and a "See a sample report" link. Right/below: a real report excerpt (the Fix first card and three check rows) as the product shot.
FORM: canon (standing exit), chosen by Karlo 2026-11-29 over the roll; seed:7f53150724011485.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
