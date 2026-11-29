# Council: rethink the agent part (2026-11-28)

Decision: **Owner (2026-11-29): neither now.** Ward 1.0 ships without the
agent and without privacy; the council's plan (analyzers first, focused
hunts, batch 3 with a pass line of 2 of 8) moves to Ward 2.0. The
analyzer gaps (HO-10/20/24) stay in 1.0. ADR 0015.

## Brief

BRIEF: Ward after the held-out eval (repo: /Users/karlo/Dev/ward)

Ward = local Claude Code plugin: plain-code analyzers (manifest, network
config, build config, dependencies via OSV, must-exist checks) prefill an
OWASP MASVS checklist; then an agent skill (/ward:check, Sonnet 5.5) reads
code to fill the open checks; Ward's code writes and citation-checks the report.

Result (20 real security-fix cases from open-source Android apps, code at the
parent commit, bar pre-registered): agent strict found 5 of 20 (HO-02, 04,
09, 18, 25); analyzers alone 2 of 20. Lenient 8 vs 6. Skill v2 = v1 (3 vs 2
of 10 on batch 1). 0 false decoys, 0 wrong citations of 809. Agent: ~$2.40
API-equivalent, ~7 min, ~100 turns per check. Code bugs: 1 of 8 found;
absences 0 of 4. Missed by both: HO-24 (Groovy `def` version variable),
HO-10 (WebView debugging in code), HO-20 (FileProvider external-path ".").
Bar rule 3 says: rethink the agent part before Plan 7 (privacy module).

Q1. What should "rethink the agent part" be?
 a) Keep as is; ship with an honest "finds about 1 in 4" and move on.
 b) Analyzers first: grow plain-code checks (HO-10/20/24-type gaps), agent
    only settles analyzer MANUALs. Cheaper and faster per check.
 c) Targeted agent passes: replace broad checklist-filling with a few
    focused hunts (exported components -> trace intent handling, file paths,
    WebView, backup rules), each with a fixed budget.
 d) b + c together.
 e) Drop the agent; Ward = analyzers + cited checklist only.
Q2. Order: a) rethink, then Plan 7 · b) Plan 7 now, rethink later ·
 c) drop Plan 7, deepen security only.
Q3. How to measure the change, given the 20 cases are now seen (tuning on
 them overfits)? a) rerun the same 20 · b) dev on the example app + a new
 small held-out batch 3 (≤8 cases) at the end · c) analyzer changes scored
 free on the 20 (no LLM), agent changes only on b's batch 3.

Constraints: Karlo is on Claude Pro, shared with other projects: about 5-6
agent runs per 5-hour window; no paid APIs (ADR 0007); model change is
Karlo's call. Portfolio project, solo, learning AI engineering. Plan 9's
final eval already cut to a small sample.

Read (only these, skim): PRODUCT.md, docs/roadmap.md, the top entry of
docs/measurements.md, evals/results/held-out/ward-check-v2.md,
plugin/skills/check/SKILL.md.

## Votes

| Member | Q1 | Q2 | Q3 |
| --- | --- | --- | --- |
| AI engineer | d | a | c |
| AppSec expert | d | a | c |
| Product owner | b | a (time-boxed, about one step) | c |
| Hiring manager | d (b first, then c) | a | c |
| Developer user | d | a | c |
| Cost and operations | d (b first, then c) | a | c |

Vetoes: Q3 a (AI engineer, AppSec, product owner, hiring manager, cost):
rerunning the 20 seen cases measures tuning, not improvement. Q1 e
(developer user, hiring manager): analyzers alone are "just a linter",
roughly lint + MobSF.

## Answers (verbatim)

### AI engineer
VOTE: Q1 d, Q2 a, Q3 c
WHY:
- Broad checklist-filling dilutes the agent's attention: ~100 turns spread across every MASVS check produced 1/8 code bugs, 0/4 absences, and 303 ungraded findings. Focused hunts with a fixed budget are the design change most likely to move recall; prompt rewording (v2 = v1) already showed it won't.
- HO-10/20/24 are pattern-matchable (setWebContentsDebuggingEnabled, FileProvider path=".", Groovy def). Deterministic, free, reproducible; spending agent turns on them is waste.
- Analyzer changes can be rescored on the 20 at zero cost; agent changes need unseen cases or the gain is just fitting.
- Plan 7 would add a second agent domain on the same broad-checklist design that just failed.
RISK of my pick: batch 3 at ≤8 cases only detects large effects (e.g. 2/8 vs 5/8); pre-register and run v2 and the new design on the same cases (paired).
I'D VETO: Q3a. Rerunning the 20 cases the changes were tuned on proves nothing and breaks the held-out discipline Plan 6 established.
IDEA: Build a dev set by planting per-hunt variants into the example app (exported activity → intent data → file path; WebView debugging, etc.), giving cheap, labeled recall per hunt while iterating, and keep batch 3 for the final check.

### Application security expert
VOTE: Q1 d, Q2 a, Q3 c
WHY:
- Two of the three misses by both arms are fixed patterns plain code can check: HO-10 `setWebContentsDebuggingEnabled(true)` with no `BuildConfig.DEBUG` guard, HO-20 a FileProvider paths file with `path="."` on external or root. Deterministic answers are what an auditor needs. HO-24 needs Groovy `def`/ext resolution: parser work, not agent work.
- 1 of 8 code bugs points to the broad checklist-filling approach, not the agent itself. Exported component → intent extra → file or SQL sink needs targeted taint-style hunts, each with a budget.
- The real asset is 0 wrong citations of 809. 303 ungraded findings is noise an auditor won't accept; fewer focused passes should improve precision as well as recall.
- Q3 c: analyzer changes are scored on the 20 with no LLM cost; only agent changes need fresh cases.
RISK of my pick: batch 3 of ≤8 cases is too small to tell gains from noise; one case moves the result about 12 points.
I'D VETO: Q3 a for agent changes: tuning hunts on the seen 20 and publishing it as a held-out score is a misleading claim.
IDEA: a prompt-injection canary fixture scored in every eval. (Chair: already done in Plan 6 steps 04-05, 3 of 3 held; the member didn't read those files.)

### Product owner
VOTE: Q1 b, Q2 a (time-boxed to about one plan step), Q3 c
WHY:
- PRODUCT.md promises "Evidence, not more findings": false alarms, explicit verdicts, no made-up citations. Ward passes all three (0 decoys, 0 of 809). 5 of 20 found isn't what's being sold; don't spend the plan budget chasing it with agent runs.
- Analyzers are the differentiator: free per user, scored for free. HO-24, HO-10 and HO-20 are plain-code checks.
- The 1-3 minute demo lands on a deterministic analyzer FAIL with file:line and a citation, not a 7-minute, 100-turn agent run.
- Rethink before Plan 7, but small: privacy is the next promised module and the bar shouldn't stall it for a whole plan.
RISK of my pick: analyzers grow case by case into HO-specific rules (overfitting in a new form); each rule must be general.
I'D VETO: Q3 a: it measures tuning, and the published eval claims to be honest.
IDEA: a Claude-Code-alone arm on 5-8 cases, so 5 of 20 has context.

### Hiring manager (persona)
VOTE: Q1 d (b first, then c), Q2 a, Q3 c
WHY:
- In 3 minutes, a pre-registered bar, real held-out fixes and "0 wrong citations of 809" set you apart from RAG tutorials. "Finds 1 in 4" helps only if the page shows what you changed because of it; with nothing after it, it reads as "gave up".
- Analyzers first: plain code (2 of 20) gets close to the $2.40, 7-minute agent run (5 of 20). In fintech I'd want deterministic checks doing most of the work.
- Focused agent passes with a budget show you can design how an agent works, not just prompt one.
- Rethink before Plan 7: a privacy module on a weak agent repeats the weakness.
RISK of my pick: b+c is too much for 5-6 runs per window; batch 3 slips and the change ships unmeasured.
I'D VETO: Q3 a (overfitting; I'd stop trusting every number). Q1 e close behind: without the agent Ward is just a linter.
IDEA: a short "what we got wrong" case study on the site: HO-10, HO-20, HO-24, and the analyzer that now catches each.

### Developer user (persona)
VOTE: Q1 d, Q2 a, Q3 c
WHY:
- Before an audit I'd run Ward 2-3 times, not on every commit. At that rate 7 minutes and a fifth of my window is fine; as a daily habit it isn't. Cheap analyzers should carry most of the load, the agent only short focused hunts.
- What I'd hand my auditor is "every control has a verdict, 0 wrong citations, 0 false alarms", not "finds 5 of 20". The misses that matter (WebView debugging, FileProvider ".", Groovy versions) should be caught by plain code in seconds.
- Focused hunts (exported component → intent handling, WebView, file paths) are what I'd do by hand before an audit; 100 turns of checklist-filling isn't.
- Q3 c: analyzer changes are free to score on the 20; only agent changes need fresh cases.
RISK of my pick: d is two projects at once for a solo dev. Do b first, then c, or Plan 7 slips for months.
I'D VETO: Q1 e. Analyzers alone are roughly lint plus MobSF, which I already have.
IDEA: a no-LLM quick mode: analyzers + cited checklist in seconds, runnable in CI on every PR; the agent's deep pass only for release or audit prep.

### Cost and operations
VOTE: Q1 d (b first, then c), Q2 a, Q3 c
WHY:
- Cost per bug found: $46 for 5 strict finds is about $9 per real bug; analyzers $0 for 2. Each new analyzer rule is free to run and to rescore on the 20.
- A whole check uses about 1/5 of a Pro window, too much as the default for users and for Karlo. Targeted passes with a fixed budget (20-30 turns each) cap the cost.
- The agent earned its keep on HO-02, 09 and 18; HO-18 (intent redirection) is code no analyzer will catch. Focus it there; don't drop it.
- Q3 c: LLM eval runs once, at the end, about 8 cases (~1.5 windows). Q3 a is ~4 windows and still overfits.
RISK of my pick: analyzer upkeep (Gradle syntax variants, OSV freshness); small rules can pile up into a fragile parser.
I'D VETO: Q3 a: about 4 Pro windows, and it can't tell a real gain from fitting.
IDEA: make agent passes opt-in (`/ward:check --deep`); the default check is analyzers only: free, seconds, no plan usage. Add "$ per strict find" to the bar.

## Synthesis (chair)

- **Agree:** Q2 a and Q3 c are unanimous. Q1 d is 5 of 6; the product
  owner's b is d's first half. Three members say the same order on
  their own: **b first, then c.**
- **Strongest new idea (cost, developer, product owner all point at it):**
  make the default check no-LLM (analyzers + cited checklist, seconds,
  CI-able) and the agent an opt-in deep pass. It fixes the cost problem
  for users and matches PRODUCT.md's "evidence first".
- **Also keep:** per-hunt planted variants in the example app as the
  dev set (AI engineer); a pre-registered, paired batch 3 at the end;
  "$ per strict find" in the bar; a "what we got wrong" page for the
  site. The injection canary already exists.
- **Guard (product owner):** every new analyzer rule must be general
  (any Groovy variable, any WebView flag), not shaped to one case.
- **Chair's recommendation:** Q1 d in order: (1) analyzer gaps and the
  no-LLM default mode, scored free on the 20; (2) 2-3 focused agent
  hunts with turn budgets, developed on planted variants; (3) one
  pre-registered batch 3 run at the end. Q2 a, time-boxed to one plan.
  Q3 c.
- **Owner decides:** (1) no-LLM default + `--deep`, a product change
  to PRODUCT.md; (2) batch 3 size and arms: new design only on 8 cases
  is 8 runs (~1.5 windows); paired with v2 doubles it; a Claude-alone
  arm adds 8 more; (3) whether this "rethink" is its own plan before
  Plan 7.
