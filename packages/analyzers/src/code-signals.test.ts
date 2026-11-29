import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { analyzeCode, debugCalls } from "./code-signals.js";

// Hand-written temp projects. Never HO-01…HO-10.

const temps: string[] = [];
afterAll(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
});
function project(files: Record<string, string>): string {
  const d = mkdtempSync(path.join(tmpdir(), "ward-code-"));
  temps.push(d);
  const all = {
    "settings.gradle": 'include ":app"',
    "app/build.gradle": 'plugins { id("com.android.application") }\n',
    "app/src/main/AndroidManifest.xml":
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application/></manifest>',
    ...files,
  };
  for (const [rel, text] of Object.entries(all)) {
    const abs = path.join(d, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  return d;
}

describe("debugCalls", () => {
  it("reads the argument and a guard on the line or up to 3 lines above", () => {
    const calls = debugCalls(
      "A.kt",
      `WebView.setWebContentsDebuggingEnabled(true)
if (BuildConfig.DEBUG) {
    WebView.setWebContentsDebuggingEnabled(true)
}
// WebView.setWebContentsDebuggingEnabled(true)
WebView.setWebContentsDebuggingEnabled(
    true)
WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)`,
    );
    expect(calls.map((c) => [c.line, c.arg, c.guarded])).toEqual([
      [1, "true", false],
      [3, "true", true],
      [6, "true", false],
      [8, "BuildConfig.DEBUG", false],
    ]);
  });
});

describe("analyzeCode: webview-debugging (MASTG-TEST-0227)", () => {
  it("FAILs on an unguarded call, at its line", async () => {
    const r = await analyzeCode(
      project({
        "app/src/main/java/x/Web.java": `class Web {
  void init() {
    WebView.setWebContentsDebuggingEnabled(true);
  }
}`,
      }),
    );
    const v = r.verdicts[0];
    expect(v?.verdict).toBe("FAIL");
    expect(v?.mastg).toEqual(["MASTG-TEST-0227"]);
    expect(v?.evidence.map((e) => [e.file, e.line])).toEqual([
      ["app/src/main/java/x/Web.java", 3],
    ]);
  });

  it("guarded or tied to DEBUG: no FAIL; debug and test sources are skipped", async () => {
    const r = await analyzeCode(
      project({
        "app/src/main/java/x/A.kt":
          "WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)\n",
        "app/src/debug/java/x/B.kt":
          "WebView.setWebContentsDebuggingEnabled(true)\n",
        "app/src/test/java/x/C.kt":
          "WebView.setWebContentsDebuggingEnabled(true)\n",
      }),
    );
    expect(r.verdicts[0]?.verdict).toBe("NO FINDING");
  });

  it("if (BuildConfig.DEBUG) settles it; another guard is MANUAL", async () => {
    const plain = await analyzeCode(
      project({
        "app/src/main/java/x/A.kt": `if (BuildConfig.DEBUG) {
    WebView.setWebContentsDebuggingEnabled(true)
}`,
      }),
    );
    expect(plain.verdicts[0]?.verdict).toBe("NO FINDING");
    const negated = await analyzeCode(
      project({
        "app/src/main/java/x/A.kt": `if (!BuildConfig.DEBUG) {
    WebView.setWebContentsDebuggingEnabled(true)
}`,
      }),
    );
    expect(negated.verdicts[0]?.verdict).toBe("MANUAL");
    const none = await analyzeCode(
      project({ "app/src/main/java/x/A.kt": "class A\n" }),
    );
    expect(none.verdicts[0]?.verdict).toBe("NO FINDING");
  });
});
