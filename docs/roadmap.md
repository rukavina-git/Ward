# Roadmap

Legend: [x] done · [ ] to do · (me) manual, done by me · (deferred)
waiting on me

Each plan teaches one part of AI engineering. The "Learn" line says which.
Rewritten after the council of 2026-11-21
(docs/council/2026-11-21-product-scope.md). Plans 3 to 6 revised after
the baseline council of 2026-11-22
(docs/council/2026-11-22-baseline-scope.md, ADR 0009).

## Done

- [x] Repo, README, licence
- [x] Claude setup: CLAUDE.md, /step, /explain, /council, reviewer, guard hook
- [x] Product council: Ward is a local pre-publish check plugin (ADR 0001)
- [x] No paid APIs: LLM work runs in Claude Code on my plan (ADR 0007)
- [x] Baseline council: claim precision and evidence, not completeness
      (ADR 0009)

## Any time
- [ ] (me) Short post on rukavina.app: the baseline, "I measured before
      building". Not blocking.

## Plan 1: foundations
Learn: how an agent calls a tool (MCP), and a repo set up for AI work.
- [x] 1.1 Stack ADRs: language and layout, retrieval storage, embeddings,
      LLM for offline work, distribution and site hosting
- [x] 1.2 Scaffold: TypeScript workspace, lint, typecheck, tests, CI
- [x] 1.3 Hello MCP: a tiny local MCP server with one tool, connected to
      Claude Code; watch the agent call it

## Plan 2: example app and baseline
Learn: what an eval is, and why you measure before you build.
- [x] 2.1 Issue list and answer key: planted security and privacy issues
      plus decoys, mapped to MASVS and MASWE
- [x] 2.2 Example Kotlin app with the planted issues, plus a clean twin;
      answer key outside the app folder
- [x] 2.3 Eval harness v0: findings format, task prompt, runner, scoring
      script (missed issues, false passes)
- [x] 2.4 Baseline: Claude Code alone, + plain checklist skill, + OWASP's
      plugin (small N, on my Claude plan)

## Plan 3: knowledge base (first RAG)
Learn: chunking, keyword and vector search, embeddings, retrieval evals,
and deciding by measurement.
- [x] Ingest MASVS and MASTG by ID (control → MASWE → test → demo);
      docs/sources.md
- [x] Chunk and store as an index file; exact ID lookup over the graph
- [x] Retrieval eval: 40–60 queries with expected IDs (recall@5, MRR),
      seeded from the baseline runs' findings
- [x] BM25 keyword search, built by hand
- [x] Extend the retrieval eval to about 150 queries
- [x] Embeddings and vector search, built by hand, compared with BM25 on
      the retrieval eval; shipped only if they win (ADR 0009). They
      didn't: BM25 ships alone (ADR 0010)

## Plan 4: MCP server and analyzers
Learn: tool use, MCP, how AI assistants call external tools.
Scope from the council of 2026-11-23
(docs/council/2026-11-23-plan4-scope.md, ADR 0011).
- [x] Held-out eval set, frozen before any check is written: about 30
      real security-fix commits from open-source Android apps (absences,
      dependency CVEs, config), decoys, a "defensible" label, and a bar
      written first
- [x] Claude Code alone on it (Sonnet 5.5 and Opus 5.5); if it aces
      this too, rethink before building analyzers (minimal gate: batch 1
      of 10, Sonnet only; result: Ward has room, docs/measurements.md)
- [x] Local MCP server (stdio): checklist, get check, search (top-k plus
      matched terms, no cutoff)
- [x] Analyzers in plain code: merged manifest, network security config,
      targetSdk (plan 4 steps 04 and 05)
- [x] Dependency check, last and cuttable: fresh OSV data matched by
      Ward, data date on every verdict (ADR 0011)
- [x] Use Ward from Claude Code while building it (.mcp.json)

## Plan 5: the check
Learn: agent workflows, skills, structured output.
Scope from the council of 2026-11-23
(docs/council/2026-11-23-plan5-scope.md, ADR 0012).
- [x] Hardening: MASWE IDs on every verdict, tool output cap, false
      NO FINDING risks give MANUAL
- [x] Report JSON schema (per control, tests nested, strict rollup) and
      a `report_skeleton` tool
- [x] Citation checker: cited IDs, file:line and quotes must exist
- [x] Skill and /ward:check, with a terminal summary
- [x] Ward on the held-out set (one arm, 10 cases)
- [x] Must-exist checks: account deletion, privacy policy link,
      data-deletion URL
- [x] Package as a Claude Code plugin; run it on my own app

## Plan 6: proof
Learn: end-to-end evals for agents, and AI security.
Scope from the council of 2026-11-24
(docs/council/2026-11-24-plan6-scope.md, ADR 0013).
- [x] (me) Merge develop → main (PR #1; branch reviews skipped,
      owner's choice)
- [x] Depth marking ("test text read" vs "title only"), free proxy
      metrics, strict scoring pre-registered
- [x] Skill v2: test text in the skeleton, NO FINDING tied to evidence;
      dev runs on the example app until the proxy passes
- [x] Label held-out batch 2 (20 cases, frozen; Karlo spot-checks)
- [x] Prompt-injection tests in code: hostile text can't change IDs,
      verdicts or the summary
- [x] Prompt-injection agent runs (1–3): canary next to a planted bug
- [x] Skill v2 on the held-out set (30 cases, strict and lenient), plus
      the analyzers-only arm
- Dropped: retrieval fixes (reranking); `search` is never called
  (ADR 0013). Revisit if v2 traces show bad hits.
- Outcome: strict 5 of 20 vs analyzers 2 of 20; rethink the agent. Owner
  (2026-11-29): Ward 1.0 ships without the agent and without privacy;
  both move to Ward 2.0 (ADR 0015).

## Plan 7: Ward 1.0, free checks only (ADR 0015)
Learn: when to cut an AI part, and shipping what the numbers support.
- [x] `/ward:check` runs plain-code checks only (skill v3.0); agent skill
      archived in prompts/ward-check-agent/
- [x] Plain-code checks for the gaps both arms missed: Groovy `def`
      version variables (HO-24), WebView debugging in code (HO-10),
      FileProvider path "." (HO-20); scored on the 20 as "seen cases":
      strict 5 of 20, was 2 (docs/measurements.md, 2026-11-29)
- [x] Summary wording: "pending" reads as "to review (no plain-code
      check)", with a get_check hint; no agent line in Depth
- [x] Merged-manifest evidence mapped back to the source manifest (AGP's
      blame file, used only when it matches exactly; library modules
      followed); injected values go to the build file line

## Plan 8: triage UI
Learn: local tools that are safe by design.
- [x] Read-only HTML report (moved from plan 5, ADR 0012):
      .ward/report.html, no JavaScript, strict CSP, app text escaped
- [x] /ward:review: local report UI (localhost only, random token), bulk
      fix / accept / skip (one form, no JavaScript)
- [x] .ward/decisions.json; reruns show new or changed items; /ward:fix

## Plan 9: website and v1 release
- [x] Final eval: the analyzers on the 20 held-out cases and the example
      app (free, no agent runs; ADR 0015). The agent numbers from Plan 6
      are published beside it as the 2.0 baseline. Done 2026-11-29 on
      0.17.0: 5 of 20 strict, same as 0.14 (docs/measurements.md)
- [x] Design pass (2026-11-29): developer-tool standard look for the
      report and site, recorded in DESIGN.md; `npm run site:build`
      builds landing, install, sample report, eval and search
- [x] Static site: demo page (a real run, generated at build time) and
      eval traces (each case links to its run folder and fix commit)
- [ ] (me) Deploy, DNS for ward.rukavina.app (steps: docs/release.md; vercel.json ready)
- [ ] Publish the plugin as @rukavina-git/ward: package and publish
      workflow ready (docs/release.md); first publish is Karlo's.
      Weekly source-update job still to do
- [ ] Case study on rukavina.app (draft: docs/case-study.md)

## Ward 2.0 (ADR 0015)
Everything here builds on what's kept: Plan 6 results, the council of
2026-11-28, the archived agent skill, 8 unseen held-out cases.
- [ ] Agent, focused hunts: exported components → intent handling, file
      paths, WebView, backup rules; each with a turn budget. Built on
      planted bugs in the example app; stop if they miss those
- [ ] Batch 3: about 8 new held-out cases. Pass: hunts find at least 2
      of 8 the free checks miss, no wrong citations. Otherwise drop the
      agent and say so on the site
- [ ] Privacy and GDPR module: sources and licences, permissions, SDK
      list, consent before analytics, Data Safety CSV diff, planted
      issues and evals

## Later
- v2 or v3: direct Claude API work (streaming, prompt caching, batches),
  optional and capped at $5 (ADR 0007)
- Play policy module (plain-code checks), licences (existing tools),
  targetSdk bump module
- Auditor and pentester pack
- Remote MCP endpoint
- iOS; web (OWASP ASVS)
