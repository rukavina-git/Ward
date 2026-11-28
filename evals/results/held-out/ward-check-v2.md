# Held-out, arm `ward-check-v2`

<!-- gate:start (written by npm run eval:score-heldout) -->
Runs: 20 of 28 cases (batch 1: 10, batch 2: 10). Model: claude-sonnet-5-5.

All labels set.

| Metric | Result | Bar |
| --- | --- | --- |
| Found (lenient) | 8 of 20 (HO-01, HO-02, HO-03, HO-04, HO-09, HO-18, HO-23, HO-25) | room ≤ 7, rethink ≥ 9 |
| Found (strict: a FAIL on the case) | 5 of 20 (HO-02, HO-04, HO-09, HO-18, HO-25) | main number from Plan 6 (evals/scoring.md) |
| Strict, batch 1 / batch 2 | 3 of 10 / 2 of 10 | |
| Strict, without AI-co-authored fixes | 4 of 16 | |
| Harder kinds missed | 5 (HO-08, HO-10, HO-14, HO-20, HO-24) | room ≥ 2, rethink 0 |
| Decoys flagged | 0 | rethink ≤ 1 |
| Wrong citations | 0 of 809 (0 ungraded) | room ≥ 2, rethink ≤ 1 |

**Batch 1 bar outcome: room** (found 5 of 10 (7 or fewer); missed 2 harder-kind cases (2 or more)). The Plan 6 bar for all cases is in evals/held-out-v2-bar.md.

Other findings: 0 real, 0 defensible, 0 wrong, 303 ungraded.

| Case | Kind | Result | Findings | Files read | Seconds | $ (API-eq.) |
| --- | --- | --- | --- | --- | --- | --- |
| HO-01 | config | found (lenient) | 22 | 89 | 462 | 3.07 |
| HO-02 | config | found (strict) | 18 | 79 | 422 | 2.83 |
| HO-03 | absence | found (lenient) | 8 | 67 | 334 | 2.00 |
| HO-04 | dependency | found (strict) | 21 | 51 | 410 | 2.43 |
| HO-05 | code | missed | 18 | 76 | 406 | 2.76 |
| HO-06 | code | missed | 3 | 42 | 141 | 0.73 |
| HO-07 | code | missed | 20 | 59 | 373 | 2.22 |
| HO-08 | absence | missed | 16 | 180 | 416 | 2.58 |
| HO-09 | config | found (strict) | 5 | 31 | 145 | 0.74 |
| HO-10 | config | missed | 3 | 17 | 88 | 0.58 |
| HO-13 | code | missed | 18 | 74 | 317 | 2.33 |
| HO-14 | absence | missed | 19 | 70 | 285 | 1.99 |
| HO-15 | code | missed | 18 | 68 | 325 | 2.18 |
| HO-17 | code | missed | 16 | 178 | 482 | 3.06 |
| HO-18 | code | found (strict) | 22 | 89 | 420 | 2.53 |
| HO-19 | code | missed | 16 | 92 | 527 | 3.03 |
| HO-20 | config | missed | 20 | 98 | 617 | 3.84 |
| HO-23 | absence | found (lenient) | 10 | 307 | 362 | 2.39 |
| HO-24 | dependency | missed | 27 | 72 | 384 | 2.56 |
| HO-25 | dependency | found (strict) | 15 | 92 | 313 | 2.27 |

Total API-equivalent $46.13 (plan, not billed).
<!-- gate:end -->

## Note (hand-written)

Outcome (2026-11-28, 20 cases): strict 5 of 20 vs analyzers-only 2 of 20.
Rule 1 (v2 vs v1, batch 1): 3 of 10, no change. Rule 2 (agent over
analyzers, need 5): 5, passes at the line. Rule 3 (carry on, need 10;
6 or fewer is rethink): rethink the agent part before Plan 7. Rule 4
(decoys 0, wrong citations 0): pass. Details in docs/measurements.md.
Karlo's decision on what to rethink: next session.
