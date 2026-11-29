import { describe, expect, it } from "vitest";
import {
  applyDecisions,
  emptyDecisions,
  fingerprint,
  triage,
  triageCounts,
} from "./decisions.js";
import { finalize } from "./rollup.js";
import { REPORT_SCHEMA, type Check, type Report } from "./schema.js";

const row = (id: string, extra: Partial<Check> = {}): Check => ({
  id,
  kind: "test",
  title: `test ${id}`,
  status: "active",
  maswe: [],
  verdict: null,
  by: null,
  reason: null,
  evidence: [],
  filesInspected: [],
  ...extra,
});

const fail = (line: number, detail = "debuggable") =>
  row("T-FAIL", {
    verdict: "FAIL",
    by: "analyzer",
    reason: "r",
    evidence: [{ file: "app/build.gradle.kts", line, detail }],
  });

function report(failRow = fail(23)): Report {
  return finalize({
    schema: REPORT_SCHEMA,
    notice: "n",
    scope: { groups: ["MASVS-CODE"], profile: null, variant: "release" },
    stamps: { wardVersion: "0", mastg: null, osvDate: null },
    analyzers: [],
    controls: [
      {
        id: "C-1",
        title: "one",
        verdict: null,
        checks: [
          failRow,
          row("T-OPEN"),
          row("T-OK", { verdict: "NO FINDING", by: "analyzer", reason: "ok" }),
        ],
      },
      { id: "C-2", title: "two", verdict: null, checks: [row("T-OPEN")] },
    ],
    gaps: { outOfScope: [] },
  });
}

const NOW = "2026-11-29T10:00:00.000Z";

describe("decisions", () => {
  it("lists each open check once; NO FINDING needs no decision", () => {
    const items = triage(report(), emptyDecisions());
    expect(items.map((i) => [i.check.id, i.state])).toEqual([
      ["T-FAIL", "new"],
      ["T-OPEN", "new"],
    ]);
  });

  it("keeps a decision when the code only moved; reopens it when the evidence changed", () => {
    const { decisions } = applyDecisions(
      report(),
      emptyDecisions(),
      [{ check: "T-FAIL", decision: "fix" }],
      NOW,
    );
    expect(triage(report(fail(40)), decisions)[0]?.state).toBe("same");
    expect(fingerprint(fail(40))).toBe(fingerprint(fail(23)));
    expect(
      triage(report(fail(23, "debuggable, also in flavor")), decisions)[0]
        ?.state,
    ).toBe("changed");
  });

  it("accept needs a reason; unknown or closed checks are refused", () => {
    const { decisions, problems } = applyDecisions(
      report(),
      emptyDecisions(),
      [
        { check: "T-FAIL", decision: "accept", reason: "  " },
        { check: "T-OK", decision: "skip" },
        { check: "T-NOPE", decision: "fix" },
        { check: "T-OPEN", decision: "accept", reason: "reviewed by hand" },
      ],
      NOW,
    );
    expect(problems.map((p) => p.check)).toEqual(["T-FAIL", "T-OK", "T-NOPE"]);
    expect(decisions.decisions).toEqual([
      expect.objectContaining({
        check: "T-OPEN",
        decision: "accept",
        reason: "reviewed by hand",
        verdict: "pending",
        decidedAt: NOW,
      }),
    ]);
  });

  it("none clears a decision; an unchanged one keeps its date", () => {
    const first = applyDecisions(
      report(),
      emptyDecisions(),
      [
        { check: "T-FAIL", decision: "skip" },
        { check: "T-OPEN", decision: "fix" },
      ],
      NOW,
    ).decisions;
    const second = applyDecisions(
      report(),
      first,
      [
        { check: "T-FAIL", decision: "none" },
        { check: "T-OPEN", decision: "fix" },
      ],
      "2026-12-01T00:00:00.000Z",
    ).decisions;
    expect(second.decisions).toEqual([
      expect.objectContaining({ check: "T-OPEN", decidedAt: NOW }),
    ]);
    expect(triageCounts(triage(report(), second))).toEqual({
      fix: 1,
      accept: 0,
      skip: 0,
      open: 1,
    });
  });
});
