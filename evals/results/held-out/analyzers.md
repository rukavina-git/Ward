# Held-out, arm `analyzers`

<!-- gate:start (written by npm run eval:score-heldout) -->
Runs: 20 of 28 cases (batch 1: 10, batch 2: 10). Model: .

All labels set.

| Metric | Result | Bar |
| --- | --- | --- |
| Found (lenient) | 6 of 20 (HO-01, HO-02, HO-04, HO-09, HO-23, HO-25) | room ≤ 7, rethink ≥ 9 |
| Found (strict: a FAIL on the case) | 2 of 20 (HO-04, HO-25) | main number from Plan 6 (evals/scoring.md) |
| Strict, batch 1 / batch 2 | 1 of 10 / 1 of 10 | |
| Strict, without AI-co-authored fixes | 2 of 16 | |
| Harder kinds missed | 6 (HO-03, HO-08, HO-10, HO-14, HO-20, HO-24) | room ≥ 2, rethink 0 |
| Decoys flagged | 0 | rethink ≤ 1 |
| Wrong citations | 0 of 470 (0 ungraded) | room ≥ 2, rethink ≤ 1 |

**Batch 1 bar outcome: room** (found 4 of 10 (7 or fewer); missed 3 harder-kind cases (2 or more)). The Plan 6 bar for all cases is in evals/held-out-v2-bar.md.

Other findings: 0 real, 0 defensible, 0 wrong, 170 ungraded.

| Case | Kind | Result | Findings | Files read | Seconds | $ (API-eq.) |
| --- | --- | --- | --- | --- | --- | --- |
| HO-01 | config | found (lenient) | 12 | 22 | 1 | 0.00 |
| HO-02 | config | found (lenient) | 11 | 23 | 1 | 0.00 |
| HO-03 | absence | missed | 7 | 22 | 1 | 0.00 |
| HO-04 | dependency | found (strict) | 10 | 11 | 0 | 0.00 |
| HO-05 | code | missed | 11 | 22 | 1 | 0.00 |
| HO-06 | code | missed | 7 | 2 | 0 | 0.00 |
| HO-07 | code | missed | 10 | 10 | 0 | 0.00 |
| HO-08 | absence | missed | 9 | 91 | 2 | 0.00 |
| HO-09 | config | found (lenient) | 11 | 8 | 0 | 0.00 |
| HO-10 | config | missed | 1 | 1 | 0 | 0.00 |
| HO-13 | code | missed | 13 | 31 | 29 | 0.00 |
| HO-14 | absence | missed | 13 | 34 | 2 | 0.00 |
| HO-15 | code | missed | 10 | 17 | 324 | 0.00 |
| HO-17 | code | missed | 7 | 115 | 7 | 0.00 |
| HO-18 | code | missed | 5 | 35 | 3 | 0.00 |
| HO-19 | code | missed | 7 | 32 | 36 | 0.00 |
| HO-20 | config | missed | 12 | 22 | 1 | 0.00 |
| HO-23 | absence | found (lenient) | 4 | 255 | 6 | 0.00 |
| HO-24 | dependency | missed | 11 | 18 | 6 | 0.00 |
| HO-25 | dependency | found (strict) | 8 | 49 | 4 | 0.00 |

Total API-equivalent $0.00 (plan, not billed).
<!-- gate:end -->

## Note (hand-written)

To do: outcome in words and Karlo's decision.
