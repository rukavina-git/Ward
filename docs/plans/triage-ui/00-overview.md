# Plan 8: triage UI

## Why
Ward 1.0 (ADR 0015) leaves many checks "to review" for a person, and the
terminal summary shows one screen. A browser view makes the report
readable and, later, lets the user decide fix / accept / skip per item.

## Steps
- 01 Read-only HTML report: write_report also writes .ward/report.html.
  One self-contained file, no JavaScript, strict CSP, every app string
  escaped. FAILs by finding first, then every control with a verdict
  filter (CSS only), what Ward read and its limits, OWASP attribution.
- 02 /ward:review: a local server (127.0.0.1 only, random token) serving
  the report with fix / accept (reason) / skip per item.
- 03 .ward/decisions.json, reruns show new or changed items; /ward:fix
  for items marked fix.

## Rules
- App text (reasons, details, quotes, file names) is untrusted: escaped,
  never in a script or an attribute without escaping, never a URL.
- Links only from Ward's own index (https).
- Checked in a real browser with Playwright: desktop and phone width,
  light and dark.
