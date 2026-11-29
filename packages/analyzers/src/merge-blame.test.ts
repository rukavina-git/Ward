import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { loadBlame, parseBlame, traceOrigin } from "./merge-blame.js";

const temps: string[] = [];
afterAll(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
});
function project(files: Record<string, string>): string {
  const d = mkdtempSync(path.join(tmpdir(), "ward-blame-"));
  temps.push(d);
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(d, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  return d;
}

const MERGED = `<manifest>
    <uses-sdk android:targetSdkVersion="34" />
    <application android:allowBackup="true">
        <provider android:name="x.P" />
        <service android:name="lib.S" />
    </application>
</manifest>`;

/** A blame file for MERGED; `$ROOT` becomes the project folder. */
const blameFor = (root: string) =>
  [
    "1<manifest>",
    '2    <uses-sdk android:targetSdkVersion="34" />',
    "2-->INJECTED",
    '3    <application android:allowBackup="true">',
    `3-->${root}/app/src/main/AndroidManifest.xml:5:5-9:19`,
    '4        <provider android:name="x.P" />',
    `4-->[:sync] ${root}/sync/build/intermediates/merged_manifest/release/processReleaseManifest/AndroidManifest.xml:3:9-40`,
    '5        <service android:name="lib.S" />',
    "5-->[com.example:lib:1.0] /home/u/.gradle/caches/lib/AndroidManifest.xml:8:9-50",
    "6    </application>",
    "7</manifest>",
  ].join("\n");

const APP_MERGED =
  "app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml";
const APP_BLAME =
  "app/build/intermediates/manifest_merge_blame_file/release/processReleaseMainManifest/manifest-merger-blame-release-report.txt";
const SYNC_MERGED =
  "sync/build/intermediates/merged_manifest/release/processReleaseManifest/AndroidManifest.xml";
const SYNC_BLAME =
  "sync/build/intermediates/manifest_merge_blame_file/release/processReleaseManifest/manifest-merger-blame-release-report.txt";

describe("parseBlame", () => {
  it("rebuilds the merged text and reads each line's origin", () => {
    const { merged, blame } = parseBlame(blameFor("/r"), "/r");
    expect(merged).toBe(MERGED);
    expect(blame.get(2)).toEqual([{ kind: "injected" }]);
    expect(blame.get(3)).toEqual([
      { kind: "file", file: "app/src/main/AndroidManifest.xml", line: 5 },
    ]);
    expect(blame.get(5)).toEqual([
      { kind: "library", library: "com.example:lib:1.0" },
    ]);
  });
});

describe("loadBlame and traceOrigin", () => {
  it("follows a library module's own blame to its source manifest", async () => {
    const root = project({});
    const syncMerged = "<manifest>\n<application>\n    <provider />\n";
    const files = {
      [APP_MERGED]: MERGED,
      [APP_BLAME]: blameFor(root),
      [SYNC_MERGED]: syncMerged,
      [SYNC_BLAME]: `1<manifest>\n2<application>\n3    <provider />\n3-->${root}/sync/src/main/AndroidManifest.xml:7:9-10:39\n`,
    };
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      writeFileSync(path.join(root, rel), text);
    }
    expect(await traceOrigin(root, APP_MERGED, 3)).toEqual({
      kind: "file",
      file: "app/src/main/AndroidManifest.xml",
      line: 5,
    });
    expect(await traceOrigin(root, APP_MERGED, 4)).toEqual({
      kind: "file",
      file: "sync/src/main/AndroidManifest.xml",
      line: 7,
    });
    expect((await traceOrigin(root, APP_MERGED, 5))?.kind).toBe("library");
  });

  it("ignores a blame file that doesn't match the merged manifest", async () => {
    const root = project({ [APP_MERGED]: MERGED.replace("34", "35") });
    mkdirSync(path.dirname(path.join(root, APP_BLAME)), { recursive: true });
    writeFileSync(path.join(root, APP_BLAME), blameFor(root));
    expect(await loadBlame(root, APP_MERGED)).toBeUndefined();
  });
});
