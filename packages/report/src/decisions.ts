/**
 * The user's triage decisions (plan 8): fix, accept (with a reason) or
 * skip, per check. Saved as .ward/decisions.json, meant to be committed
 * and reviewed in PRs. Each decision remembers what it was made on (the
 * verdict and an evidence fingerprint), so a rerun can show only the
 * items that are new or changed since.
 */
import { createHash } from "node:crypto";
import * as z from "zod/v4";
import type { Check, Report } from "./schema.js";

export const DECISIONS_SCHEMA = "ward-decisions/1";
export const DECISION_KINDS = ["fix", "accept", "skip"] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];
export const DECISION_REASON_MAX = 500;
/** More decisions than checks in any scope: not a decisions file. */
export const MAX_DECISIONS = 2000;

export const decisionSchema = z.object({
  check: z.string().min(1).max(64),
  decision: z.enum(DECISION_KINDS),
  /** Required for accept: why the risk is fine for this app. */
  reason: z.string().max(DECISION_REASON_MAX).optional(),
  /** What the decision was made on. */
  verdict: z.string().max(20),
  fingerprint: z.string().max(64),
  decidedAt: z.string().max(40),
});
export type Decision = z.infer<typeof decisionSchema>;

export const decisionsSchema = z.object({
  schema: z.literal(DECISIONS_SCHEMA),
  decisions: z.array(decisionSchema).max(MAX_DECISIONS),
});
export type Decisions = z.infer<typeof decisionsSchema>;

export const emptyDecisions = (): Decisions => ({
  schema: DECISIONS_SCHEMA,
  decisions: [],
});

/**
 * What a decision rests on: the verdict and the evidence's files and
 * details. Line numbers are left out, so code moving down a file doesn't
 * reopen a decision; a new file or a changed detail does.
 */
export function fingerprint(check: Check): string {
  const parts = check.evidence.map((e) => `${e.file}\u0000${e.detail}`).sort();
  return createHash("sha256")
    .update(`${check.verdict ?? "pending"}\u0001${parts.join("\u0001")}`)
    .digest("hex")
    .slice(0, 16);
}

/** Verdicts a person can triage. NO FINDING and N/A need nothing. */
export const triageable = (c: Check): boolean =>
  c.verdict === null ||
  c.verdict === "FAIL" ||
  c.verdict === "MANUAL" ||
  c.verdict === "NEEDS DYNAMIC";

export type TriageState = "new" | "changed" | "same";

export interface TriageItem {
  check: Check;
  decision?: Decision;
  /** new: never decided; changed: decided on other evidence; same. */
  state: TriageState;
}

/**
 * One item per triageable check (a check under several controls is one
 * item), in report order, with its decision and state.
 */
export function triage(report: Report, decisions: Decisions): TriageItem[] {
  const byCheck = new Map(decisions.decisions.map((d) => [d.check, d]));
  const seen = new Set<string>();
  const out: TriageItem[] = [];
  for (const c of report.controls)
    for (const t of c.checks) {
      if (seen.has(t.id) || !triageable(t)) continue;
      seen.add(t.id);
      const d = byCheck.get(t.id);
      out.push({
        check: t,
        ...(d && { decision: d }),
        state: !d
          ? "new"
          : d.fingerprint === fingerprint(t)
            ? "same"
            : "changed",
      });
    }
  return out;
}

export interface DecisionInput {
  check: string;
  decision: DecisionKind | "none";
  reason?: string;
}

export type DecisionProblem = { check: string; problem: string };

/**
 * Applies form input to the saved decisions: sets, replaces or clears
 * (`none`) each item's decision, stamped with the item's current verdict
 * and fingerprint. Only triageable checks in the report can be decided;
 * accept needs a reason. Decisions for checks not in this report are kept.
 */
export function applyDecisions(
  report: Report,
  saved: Decisions,
  input: readonly DecisionInput[],
  now: string,
): { decisions: Decisions; problems: DecisionProblem[] } {
  const items = new Map(triage(report, saved).map((i) => [i.check.id, i]));
  const next = new Map(saved.decisions.map((d) => [d.check, d]));
  const problems: DecisionProblem[] = [];
  for (const x of input) {
    const item = items.get(x.check);
    if (!item) {
      problems.push({
        check: x.check,
        problem: "not an open item in this report",
      });
      continue;
    }
    if (x.decision === "none") {
      next.delete(x.check);
      continue;
    }
    const reason = (x.reason ?? "").trim().slice(0, DECISION_REASON_MAX);
    if (x.decision === "accept" && reason === "") {
      problems.push({ check: x.check, problem: "accept needs a reason" });
      continue;
    }
    const prev = next.get(x.check);
    const fp = fingerprint(item.check);
    // An unchanged decision keeps its date.
    if (
      prev?.decision === x.decision &&
      (prev.reason ?? "") === reason &&
      prev.fingerprint === fp
    )
      continue;
    next.set(x.check, {
      check: x.check,
      decision: x.decision,
      ...(reason !== "" && { reason }),
      verdict: item.check.verdict ?? "pending",
      fingerprint: fp,
      decidedAt: now,
    });
  }
  return {
    decisions: {
      schema: DECISIONS_SCHEMA,
      decisions: [...next.values()].sort((a, b) =>
        a.check.localeCompare(b.check),
      ),
    },
    problems,
  };
}

/** Counts for the summary: decisions per kind, and items new or changed. */
export function triageCounts(items: readonly TriageItem[]): {
  fix: number;
  accept: number;
  skip: number;
  open: number;
} {
  const n = { fix: 0, accept: 0, skip: 0, open: 0 };
  for (const i of items) {
    if (i.state !== "same" || !i.decision) n.open++;
    else n[i.decision.decision]++;
  }
  return n;
}
