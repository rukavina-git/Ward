# 15. Ward 1.0: free checks only; agent and privacy move to 2.0

Date: 2026-11-29
Status: Accepted

## Context
Plan 6 step 06 measured skill v2 on 20 held-out cases: the agent found
5 of 20 by a real FAIL, the analyzers alone 2 of 20. Skill v2 was no
better than v1 (3 of 10 on batch 1). Precision held (0 decoys, 0 wrong
citations of 809), but each agent check costs about $2.40
API-equivalent and 7 minutes, and Karlo's Pro plan fits about 5–6 runs
per 5-hour window. The pre-registered bar said: rethink the agent part
before Plan 7. The council of 2026-11-28
(docs/council/2026-11-28-agent-rethink.md) proposed analyzers first,
then focused agent hunts, then a batch 3 of about 8 new cases.

## Options
- **Rethink the agent now** (council). Con: 1.5+ windows of runs before
  anything ships; privacy waits behind it.
- **Ship 1.0 with the agent as is** ("finds about 1 in 4"). Con: slow
  and costly per check for little over the free checks.
- **Drop the agent for good.** Con: it found HO-09 and HO-18, which no
  plain-code check did; that work is worth a second try.
- **Ward 1.0 without the agent and without privacy; both in 2.0**
  (chosen). A usable product sooner, at no running cost.

## Decision
- `/ward:check` runs Ward's plain-code checks only and writes the cited
  report. Open checks stay "pending" for a person to review (skill
  v3.0). Version 0.14.0.
- The agent skill (v2.1) is archived in prompts/ward-check-agent/.
- Privacy and GDPR (old Plan 7) move to Ward 2.0. PRODUCT.md's "v1
  only with both modules" is replaced.
- 1.0 adds plain-code checks for the gaps both arms missed: Groovy
  `def` version variables (HO-24), WebView debugging in code (HO-10),
  FileProvider path "." (HO-20). Their score on the 20 cases is labelled
  "seen cases": those checks were written from them.
- The final eval for 1.0 is the analyzers on the 20 cases: free, no
  agent runs.

## Kept for 2.0
- All results: evals/results/held-out/, docs/measurements.md, the
  council minutes, the archived skill.
- The 8 held-out cases not used (HO-11, 12, 16, 21, 22, 26–28) stay
  unseen.
- The plan from the council: focused hunts with turn budgets, built on
  planted bugs in the example app first; stop there if they miss those.
  Then batch 3 (about 8 new cases). Pass line, set now: the hunts find
  at least 2 of 8 that the free checks miss, with no wrong citations.
  Below that, the agent is dropped and the site says so.
- Privacy module (sources, SDK list, consent, Data Safety diff).

## Consequences
- Easier: every check is free, takes seconds and gives the same answer
  each time; no plan usage for evals; 1.0 ships sooner.
- Harder: fewer checks decided per run; many stay pending. The headline
  claim narrows to "a cited checklist with exact facts from plain code".
- Revisit when 2.0 starts.
