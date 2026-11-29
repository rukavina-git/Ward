/**
 * Code signals: fixed API calls whose presence decides a MASTG test, found
 * by a line scan of shipped Kotlin and Java sources (same files as the
 * must-exist scan). No call graph and no data flow: a signal Ward can't
 * settle from the line itself is MANUAL, never a guess.
 *
 * - webview-debugging (MASTG-TEST-0227): the test fails if
 *   `WebView.setWebContentsDebuggingEnabled(true)` is called
 *   unconditionally or without checking that the app is debuggable.
 */
import path from "node:path";
import { findManifests, readCapped } from "./find.js";
import type { Location, Verdict } from "./manifest.js";
import { sourceFiles, stripCodeComment } from "./must-exist.js";

export const CODE_MASTG = { "webview-debugging": ["MASTG-TEST-0227"] };

export interface CodeEvidence extends Location {
  detail: string;
}

export interface CodeVerdict {
  check: "webview-debugging";
  verdict: Verdict;
  mastg: string[];
  reason: string;
  evidence: CodeEvidence[];
}

export interface CodeReport {
  analyzer: "code";
  limits: string[];
  scanned: { files: number; truncated: boolean };
  verdicts: CodeVerdict[];
}

const CALL = /\bsetWebContentsDebuggingEnabled\s*\(\s*([^)]*)\)?/;
/** A debuggable check: BuildConfig.DEBUG, FLAG_DEBUGGABLE, isDebuggable. */
const GUARD = /\bDEBUG\b|FLAG_DEBUGGABLE|\bisDebuggable\b|\bdebuggable\b/i;
/** Lines above a call that may hold its `if`. */
const GUARD_LINES = 3;

export interface DebugCall extends Location {
  /** The argument as written (untrusted app text, clipped). */
  arg: string;
  /** A debuggable check on the call's line or just above it. */
  guarded: boolean;
  /** The guard is exactly `if (BuildConfig.DEBUG)`: settled, not MANUAL. */
  plainGuard: boolean;
}

const PLAIN_GUARD = /\bif\s*\(\s*BuildConfig\.DEBUG\s*\)/;

/** `setWebContentsDebuggingEnabled(…)` calls in one file's lines. */
export function debugCalls(file: string, text: string): DebugCall[] {
  const lines = text
    .split("\n")
    .map((l) => stripCodeComment(l.endsWith("\r") ? l.slice(0, -1) : l));
  const out: DebugCall[] = [];
  lines.forEach((line, i) => {
    const m = CALL.exec(line);
    if (!m) return;
    // An argument on the next line: `setWebContentsDebuggingEnabled(\n true)`.
    let arg = (m[1] ?? "").trim();
    if (arg === "" && !line.slice(m.index).includes(")")) {
      arg = (lines[i + 1] ?? "").replace(/\).*$/, "").trim();
    }
    const above = lines.slice(Math.max(0, i - GUARD_LINES), i).join("\n");
    out.push({
      file,
      line: i + 1,
      arg: arg.slice(0, 120),
      guarded: GUARD.test(line.slice(0, m.index)) || GUARD.test(above),
      plainGuard:
        PLAIN_GUARD.test(line.slice(0, m.index)) ||
        (PLAIN_GUARD.test(above) && !/\belse\b/.test(above)),
    });
  });
  return out;
}

export async function analyzeCode(projectRoot: string): Promise<CodeReport> {
  const found = await findManifests(projectRoot);
  const { files, truncated } = await sourceFiles(found.root);
  const limits = [
    "A line scan of Kotlin and Java in non-test, non-debug source sets. It doesn't follow calls or values: a guard more than 3 lines above a call, or in a caller, isn't seen.",
    "Generated code, prebuilt libraries and other build outputs aren't scanned.",
  ];
  if (truncated) {
    limits.push("The file walk hit a cap: some files weren't scanned.");
  }
  const calls: DebugCall[] = [];
  for (const file of files) {
    if (!/\.(kt|java)$/.test(file)) continue;
    try {
      calls.push(
        ...debugCalls(file, await readCapped(path.join(found.root, file))),
      );
    } catch {
      limits.push(`${file}: not read (too big or not a regular file).`);
    }
  }
  return {
    analyzer: "code",
    limits,
    scanned: { files: files.length, truncated },
    verdicts: [webViewDebugging(calls, truncated)],
  };
}

function webViewDebugging(calls: DebugCall[], truncated: boolean): CodeVerdict {
  const base = {
    check: "webview-debugging" as const,
    mastg: CODE_MASTG["webview-debugging"],
  };
  const detail = (c: DebugCall) =>
    `setWebContentsDebuggingEnabled(${c.arg})${c.guarded ? ", a debuggable check nearby" : ""}`;
  // `false`, or an argument that is itself the debuggable check, is fine.
  const enabling = calls.filter(
    (c) =>
      c.arg !== "false" &&
      !(c.arg !== "true" && GUARD.test(c.arg)) &&
      !(c.arg === "true" && c.plainGuard),
  );
  const open = enabling.filter((c) => c.arg === "true" && !c.guarded);
  if (open.length > 0) {
    return {
      ...base,
      verdict: "FAIL",
      reason:
        "WebView.setWebContentsDebuggingEnabled(true) is called with no debuggable check (BuildConfig.DEBUG or FLAG_DEBUGGABLE) on the line or just above it, so release builds let a connected computer inspect and change every WebView. WebView already enables debugging for debuggable builds: remove the call, or guard it.",
      evidence: open.map((c) => ({
        file: c.file,
        line: c.line,
        detail: detail(c),
      })),
    };
  }
  if (enabling.length > 0) {
    return {
      ...base,
      verdict: "MANUAL",
      reason:
        "setWebContentsDebuggingEnabled is called with a value or guard Ward can't settle from the line. Check that it can only be true in debuggable builds.",
      evidence: enabling.map((c) => ({
        file: c.file,
        line: c.line,
        detail: detail(c),
      })),
    };
  }
  if (truncated) {
    return {
      ...base,
      verdict: "MANUAL",
      reason:
        "No setWebContentsDebuggingEnabled call that enables debugging in the files scanned, but the scan hit a cap.",
      evidence: [],
    };
  }
  return {
    ...base,
    verdict: "NO FINDING",
    reason:
      calls.length > 0
        ? "setWebContentsDebuggingEnabled is only called to disable debugging, with a debuggable check as its value, or inside if (BuildConfig.DEBUG)."
        : "No setWebContentsDebuggingEnabled call in the app's Kotlin or Java sources (WebView debugging is then on only in debuggable builds).",
    evidence: [],
  };
}
