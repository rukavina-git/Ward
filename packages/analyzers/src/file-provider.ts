/**
 * FileProvider path configs (MASTG-TEST-0357): a provider's
 * `android.support.FILE_PROVIDER_PATHS` XML must not share a whole
 * storage root. The test fails on `<root-path>`, or a `path` of "/",
 * "." or "" (no `path` attribute shares the root too). Plain XML
 * reading; the res file is looked up next to each source manifest.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { readCapped, type ManifestFile } from "./find.js";
import type { Location } from "./manifest.js";
import { parseXml, XmlError, type XmlElement } from "./xml.js";

export const FILE_PROVIDER_PATHS = "android.support.FILE_PROVIDER_PATHS";

/** The elements a FileProvider paths file may hold. */
const PATH_TAGS = new Set([
  "root-path",
  "files-path",
  "cache-path",
  "external-path",
  "external-files-path",
  "external-cache-path",
  "external-media-path",
]);

const WHOLE_ROOT = new Set(["", ".", "/", "./"]);

export interface PathsFinding extends Location {
  detail: string;
}

export interface PathsResult {
  /** Paths files read, relative to the project root. */
  read: { file: string }[];
  /** `@xml/name` references no source res folder had. */
  missing: string[];
  /** Files that didn't parse. */
  errors: (Location & { message: string })[];
  /** Entries that share a whole root. */
  broad: PathsFinding[];
}

/** `@xml/provider_paths` → `provider_paths`; anything else → undefined. */
export function xmlResource(ref: string): string | undefined {
  return /^@xml\/([A-Za-z0-9_]+)$/.exec(ref.trim())?.[1];
}

/** Entries in one paths file that share a whole storage root. */
export function broadEntries(file: string, root: XmlElement): PathsFinding[] {
  const out: PathsFinding[] = [];
  for (const el of root.children) {
    if (!PATH_TAGS.has(el.name)) continue;
    const attr = el.attributes.find((a) => a.uri === "" && a.local === "path");
    const name = el.attributes.find((a) => a.local === "name")?.value;
    const label = `<${el.name}${name ? ` name="${name}"` : ""}`;
    if (el.name === "root-path") {
      out.push({
        file,
        line: el.line,
        detail: `${label}>: shares the device's whole file system root`,
      });
    } else if (attr === undefined || WHOLE_ROOT.has(attr.value.trim())) {
      out.push({
        file,
        line: attr?.line ?? el.line,
        detail: `${label} path="${attr?.value ?? ""}">: shares the whole ${el.name.replace(/-path$/, "")} directory`,
      });
    }
  }
  return out;
}

/**
 * Reads every source copy of the named `@xml` resources (each source
 * set's res/xml next to its manifest, test sets aside).
 */
export async function readPathsFiles(
  refs: string[],
  manifests: ManifestFile[],
  projectRoot: string,
): Promise<PathsResult> {
  const out: PathsResult = { read: [], missing: [], errors: [], broad: [] };
  const dirs = [
    ...new Set(
      manifests
        .filter((m) => m.kind === "source")
        .filter((m) => !/test/i.test(m.sourceSet ?? ""))
        .map((m) => path.dirname(m.abs)),
    ),
  ];
  for (const ref of [...new Set(refs)]) {
    const name = xmlResource(ref);
    const hits = name
      ? dirs
          .map((d) => path.join(d, "res", "xml", `${name}.xml`))
          .filter((f) => existsSync(f))
      : [];
    if (hits.length === 0) {
      out.missing.push(ref);
      continue;
    }
    for (const abs of hits) {
      const file = path.relative(projectRoot, abs).split(path.sep).join("/");
      try {
        const root = parseXml(await readCapped(abs));
        out.read.push({ file });
        out.broad.push(...broadEntries(file, root));
      } catch (e) {
        out.errors.push({
          file,
          line: e instanceof XmlError ? e.line : 0,
          message: e instanceof Error ? e.message : String(e),
        });
      }
    }
  }
  return out;
}
