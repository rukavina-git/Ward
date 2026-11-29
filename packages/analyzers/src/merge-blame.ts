/**
 * Maps a merged manifest's lines back to the manifests they came from,
 * using the blame file the Android Gradle plugin writes next to it
 * (build/intermediates/manifest_merge_blame_file/<variant>/<task>/
 * manifest-merger-blame-<variant>-report.txt). Each merged line `N…`
 * is followed by `N-->origin` lines: a file:line:col range, a library
 * `[group:name:version] path:…`, or `INJECTED` (from the build files).
 *
 * The blame is used only when it reproduces the merged manifest Ward read
 * exactly, so a stale blame file never moves evidence to a wrong line.
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { readCapped } from "./find.js";

export type Origin =
  | { kind: "file"; file: string; line: number }
  | { kind: "library"; library: string }
  | { kind: "injected" };

/** Origins per merged line (1-based), first origin first. */
export type Blame = Map<number, Origin[]>;

const ORIGIN_RE = /^(?:\[([^\]]+)\] )?(.+?):(\d+):\d+(?:-\d+(?::\d+)?)?$/;

/**
 * Parses a blame file. Returns the merged text it describes and the
 * origins; `root` turns absolute paths under the project into relative
 * ones (paths outside it stay absolute and are never used as evidence).
 */
export function parseBlame(
  text: string,
  root: string,
): { merged: string; blame: Blame } {
  const content: string[] = [];
  const blame: Blame = new Map();
  for (const raw of text.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const ann = /^(\d+)-->(.*)$/.exec(line);
    if (ann?.[1] !== undefined) {
      const n = Number(ann[1]);
      const origin = parseOrigin((ann[2] ?? "").trim(), root);
      if (origin) blame.set(n, [...(blame.get(n) ?? []), origin]);
      continue;
    }
    const c = /^(\d+)(.*)$/.exec(line);
    if (c?.[1] !== undefined && Number(c[1]) === content.length + 1) {
      content.push(c[2] ?? "");
    }
  }
  return { merged: content.join("\n"), blame };
}

function parseOrigin(s: string, root: string): Origin | undefined {
  if (s === "INJECTED") return { kind: "injected" };
  const m = ORIGIN_RE.exec(s);
  if (!m?.[2] || m[3] === undefined) return undefined;
  const rel = path.relative(root, m[2]);
  // A library module of this project (`[:sync] /root/sync/build/…`) is a
  // file under root; an external library's path is in the Gradle cache.
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return { kind: "library", library: m[1] ?? m[2] };
  }
  return {
    kind: "file",
    file: rel.split(path.sep).join("/"),
    line: Number(m[3]),
  };
}

const same = (a: string, b: string) =>
  a.replace(/\r\n/g, "\n").trimEnd() === b.replace(/\r\n/g, "\n").trimEnd();

/**
 * The blame for a merged manifest (path relative to root), or undefined
 * when there is no blame file that matches it exactly.
 */
export async function loadBlame(
  root: string,
  mergedFile: string,
): Promise<Blame | undefined> {
  const m = /^(.*?)\/?build\/intermediates\/merged_manifests?\/([^/]+)\//.exec(
    mergedFile,
  );
  if (m?.[2] === undefined) return undefined;
  const base = path.join(
    root,
    m[1] ?? "",
    "build",
    "intermediates",
    "manifest_merge_blame_file",
    m[2],
  );
  let text: string;
  try {
    text = await readCapped(path.join(root, mergedFile));
  } catch {
    return undefined;
  }
  const tasks = await readdir(base, { withFileTypes: true }).catch(() => []);
  for (const t of tasks) {
    if (!t.isDirectory()) continue;
    const files = await readdir(path.join(base, t.name)).catch(() => []);
    for (const f of files.filter((x) =>
      /^manifest-merger-blame-.*\.txt$/.test(x),
    )) {
      const parsed = parseBlame(
        await readCapped(path.join(base, t.name, f)).catch(() => ""),
        root,
      );
      if (parsed.blame.size > 0 && same(parsed.merged, text)) {
        return parsed.blame;
      }
    }
  }
  return undefined;
}

/**
 * Follows a merged line to a source manifest: through this project's
 * library modules' merged manifests too (each with its own blame), at
 * most 4 steps. The result is a source file:line, an external library,
 * INJECTED, or undefined (no blame for that line).
 */
export async function traceOrigin(
  root: string,
  file: string,
  line: number,
  cache = new Map<string, Blame | undefined>(),
): Promise<Origin | undefined> {
  let at = { file, line };
  for (let step = 0; step < 4; step++) {
    if (!cache.has(at.file)) cache.set(at.file, await loadBlame(root, at.file));
    const origin = cache.get(at.file)?.get(at.line)?.[0];
    if (origin?.kind !== "file") return origin;
    if (!/\/build\/intermediates\//.test(`/${origin.file}`)) return origin;
    at = { file: origin.file, line: origin.line };
  }
  return undefined;
}
