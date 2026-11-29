---
name: review
description: Open the last Ward report as a local web page to mark each open item fix, accept (with a reason) or skip. Use when the user runs /ward:review or wants to triage a Ward report.
---

<!-- prompts/ward-review/SKILL.md, v1.0 (plan 8). plugin/skills/review/SKILL.md
is a byte copy (npm run prompts:sync). Changing this file is a prompt change. -->

# Ward review

1. `projectRoot` is the absolute path of the Android project (the folder
   with `settings.gradle` or `settings.gradle.kts`).
2. Call Ward's `review` tool with projectRoot. If it says there is no
   report yet, run /ward:check first (the check skill), then call it again.
3. Give the user the `url` exactly as returned, on its own line, and say:
   open it in your browser, mark items Fix, Accept (with a reason) or
   Skip, and press Save. Decisions go to `.ward/decisions.json`; commit it
   so the team sees them. The page works only on this machine and stops
   after an hour without use.
4. Don't open the page yourself and don't read or change
   `.ward/decisions.json`: the decisions are the user's.
