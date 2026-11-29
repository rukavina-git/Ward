/**
 * Files in the checked app's .ward/ folder: the report and the user's
 * decisions. Writes stay inside projectRoot and never follow a symlink.
 */
import {
  lstat,
  mkdir,
  readFile,
  realpath,
  rename,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  decisionsSchema,
  emptyDecisions,
  reportSchema,
  type Decisions,
  type Report,
} from "@ward/report";
import { isInside } from "./project-path.js";

export const REPORT_DIR = ".ward";
export const REPORT_FILE = "report.json";
export const HTML_FILE = "report.html";
export const DECISIONS_FILE = "decisions.json";
/** Everything in .ward/ is local, except the decisions (committed). */
export const WARD_GITIGNORE = "*\n!.gitignore\n!decisions.json\n";
const MAX_BYTES = 5_000_000;

/** Writes `.ward/<name>` atomically, inside root, not through a symlink. */
export async function writeWardFile(
  root: string,
  name: string,
  content: string,
): Promise<void> {
  const dir = path.join(root, REPORT_DIR);
  await mkdir(dir, { recursive: true });
  if (!isInside(root, await realpath(dir))) {
    throw new Error(".ward is outside projectRoot");
  }
  const target = path.join(dir, name);
  const info = await lstat(target).catch(() => null);
  if (info && !info.isFile()) throw new Error(`${name} is not a regular file`);
  const tmp = `${target}.${String(process.pid)}.tmp`;
  await writeFile(tmp, content);
  await rename(tmp, target);
}

async function readWardJson(root: string, name: string): Promise<unknown> {
  const file = path.join(root, REPORT_DIR, name);
  const info = await lstat(file).catch(() => null);
  if (!info) return undefined;
  if (!info.isFile() || info.size > MAX_BYTES) {
    throw new Error(`${REPORT_DIR}/${name} is not a readable file`);
  }
  if (!isInside(root, await realpath(file))) {
    throw new Error(`${REPORT_DIR}/${name} is outside projectRoot`);
  }
  return JSON.parse(await readFile(file, "utf8")) as unknown;
}

/** The saved report, undefined when there is none yet. */
export async function readReport(root: string): Promise<Report | undefined> {
  const json = await readWardJson(root, REPORT_FILE);
  if (json === undefined) return undefined;
  const parsed = reportSchema.safeParse(json);
  if (!parsed.success)
    throw new Error(`${REPORT_DIR}/${REPORT_FILE} is not a Ward report`);
  return parsed.data;
}

/**
 * The saved decisions; empty when there are none. A file that isn't a
 * decisions file is an error, never silently replaced.
 */
export async function readDecisions(root: string): Promise<Decisions> {
  const json = await readWardJson(root, DECISIONS_FILE);
  if (json === undefined) return emptyDecisions();
  const parsed = decisionsSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(
      `${REPORT_DIR}/${DECISIONS_FILE} is not a Ward decisions file`,
    );
  }
  return parsed.data;
}
