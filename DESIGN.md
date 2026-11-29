---
name: Ward
description: Pre-publish check for Android apps; site and report share one quiet developer-tool system.
colors:
  ink: "#0b0d12"
  ink-2: "#3a3f4b"
  muted: "#5d6472"
  paper: "#ffffff"
  surface: "#f7f8fa"
  line: "#e5e7eb"
  line-2: "#d4d7dd"
  cobalt: "#2f56e0"
  cobalt-wash: "#eef2fe"
  verdict-fail: "#c0262d"
  verdict-fail-wash: "#fdeeee"
  verdict-review: "#8a5a00"
  verdict-review-wash: "#fdf5e1"
  verdict-manual: "#41516f"
  verdict-manual-wash: "#edf0f6"
  verdict-dynamic: "#6a43b5"
  verdict-dynamic-wash: "#f2edfb"
  verdict-nofinding: "#21733a"
  verdict-nofinding-wash: "#e9f5ec"
  dark-paper: "#0b0d12"
  dark-surface: "#11141b"
  dark-ink: "#eceef2"
  dark-cobalt: "#8aa4ff"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(40px, 5.2vw, 62px)"
    fontWeight: 650
    lineHeight: 1.02
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.4vw, 40px)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
  code:
    fontFamily: "Geist Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "13px"
rounded:
  pill: "5px"
  control: "7px"
  button: "9px"
  card: "10px"
  shot: "14px"
spacing:
  gutter-phone: "16px"
  gutter: "24px"
  band: "96px"
  band-phone: "64px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    height: "42px"
    padding: "0 18px"
  button-ghost:
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "42px"
    padding: "0 18px"
  verdict-pill-fail:
    backgroundColor: "{colors.verdict-fail-wash}"
    textColor: "{colors.verdict-fail}"
    rounded: "{rounded.pill}"
    height: "20px"
    padding: "0 7px"
  finding-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.card}"
---

# Design System: Ward

## Overview

**Creative North Star: "The developer-tool standard, done carefully"**

Ward looks like the tools its users already trust (Linear, Vercel, Biome docs): white or near-black ground, one ink, one cobalt accent, hairline borders, and nothing that performs "security". Karlo chose this canon over two bolder directions on 2026-11-29; the craft bar is those products. The site (`site/`) and the report (`packages/report/src/html.ts`) share the tokens; the report keeps system fonts because it must stay self-contained under a strict CSP.

The only colour with meaning is the verdict scale. Each verdict has one hue and one wash, used identically in pills, the summary bar, legends and filters, on every surface.

**Key Characteristics:**
- Restrained palette: ink, greys tinted cool, cobalt for links and focus, verdict hues for status only.
- Real product output is the imagery: report excerpts and the real `/ward:check` summary, never mock-ups or icons-in-tiles.
- Honest copy rules are visual rules: no PASS, no score, no ready badge, no shields or padlocks.

## Colors

- **Ink (#0b0d12)** text and primary buttons; **Ink 2 / Muted** for secondary text, never plain grey on colour.
- **Cobalt (#2f56e0, dark #8aa4ff)** links, focus rings, selection wash, radio accent. Not for decoration.
- **Verdicts:** FAIL red, To review amber, Manual slate, Needs a running app violet, No finding green, N/A grey. Each as text on its wash; solid hue only in the summary bar and the FAIL card header pill.
- Dark mode follows `prefers-color-scheme`; every token has a dark value in the same file.

## Typography

Geist for everything on the site, Geist Mono only for code, commands, file:line and check IDs (never as a "technical" costume). Display is tight (-0.04em) and balanced; body measure stays under 70ch. Counts use tabular numerals. The report uses the system sans and monospace stacks with the same sizes.

## Layout

Max width 1120px (site), 1000px (report), 24px gutters (16px on phones). Sections are full-width bands separated by hairlines, alternating paper and surface. Wide tables scroll inside their own container; the page never scrolls sideways. Two-column grids collapse to one at 900px and use `minmax(0, 1fr)` so code blocks can't widen the page.

## Elevation & Depth

Flat. Depth comes from surface tints and 1px lines. One soft shadow exists: the product shot and the terminal block on the landing page.

## Shapes

Small, consistent radii: 5px pills, 7px filter chips, 9px buttons, 10px cards and tables, 14px for the product shot. Full borders only; no one-sided accent bars.

## Components

- **Verdict pill:** 20px high, 11.5px semibold label, hue on wash.
- **Finding card:** bordered card, FAIL-wash header with a solid FAIL pill and the file:line in mono, then IDs, reason and evidence.
- **Check row:** two-column grid, pill column (128px) aligned down the list, content beside it; stacks on phones.
- **Decision fieldset (report review mode):** dashed border while undecided, solid once decided.
- **Command block:** surface tint, mono command, Copy button that confirms in green.
- **Mark:** a W whose last stroke runs on as a check, on a rounded tile (radius 8 of 32). Tile in ink with a white W in light mode, inverted in dark; the check stroke is blue (#6b8bff on ink, #2f56e0 on the light tile). Same SVG in the site nav, the report and the favicon (`site/src/icon.svg`; the .ico and touch icon are rendered from it).
- **Demo tour:** one surface box. Inside its top, a step bar of labelled segments (current in cobalt, done in ink-2) that doubles as navigation; round chevron buttons sit on the box's left and right edges, half outside, at a fixed height so they stay under the pointer as the box resizes (inside, beside the step bar, on phones). Each step: caption left, real screenshot right, stacked on phones. Screenshots come from `npm run site:shots` (light, dark, wide and phone width); the site build warns when Ward's output no longer matches them. Swipe and the step links work without JS.
- **Report pages on the site:** the sample report and review demo are Ward's own HTML (own CSP), shown in a full-height frame under the normal site header, so the header stays and the logo goes home. The framed copy drops the report's app bar and opens outside links in the whole tab.

## Do's and Don'ts

- Do show real Ward output; label it as from the example app.
- Do keep every number traceable to `docs/measurements.md` or `evals/results`.
- Don't use shields, padlocks, check marks meaning "safe", scores or "ready" badges.
- Don't add eyebrow labels above headings or gradient text.
- Don't introduce a second accent colour; verdict hues are not brand colours.
