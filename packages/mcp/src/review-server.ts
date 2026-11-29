/**
 * /ward:review's local web page (plan 8 step 02). A small HTTP server in
 * the MCP server's process, one per project:
 * - listens on 127.0.0.1 only, on a random port;
 * - every request needs a random 32-byte token (in the URL Ward gives the
 *   user), compared in constant time;
 * - the Host header must be 127.0.0.1:<port> (blocks DNS rebinding), and a
 *   POST must come from that origin (blocks cross-site form posts);
 * - no JavaScript on the page, strict CSP, no caching;
 * - it only reads .ward/report.json and reads and writes
 *   .ward/decisions.json; it stops after an hour without requests.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { realpath } from "node:fs/promises";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import {
  applyDecisions,
  renderHtml,
  triage,
  type DecisionInput,
  type DecisionProblem,
} from "@ward/report";
import {
  DECISIONS_FILE,
  readDecisions,
  readReport,
  writeWardFile,
} from "./ward-dir.js";

export const IDLE_MS = 60 * 60 * 1000;
const MAX_BODY = 1_000_000;

export interface ReviewServer {
  root: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

const running = new Map<string, ReviewServer>();

const CSP =
  "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

/** Starts the review page for `root`, or returns the one already running. */
export async function startReview(
  root: string,
  options: {
    links?: ReadonlyMap<string, string>;
    idleMs?: number;
    now?: () => string;
  } = {},
): Promise<ReviewServer> {
  // One server per real folder, however the path was spelled.
  root = await realpath(root);
  const existing = running.get(root);
  if (existing) return existing;

  const token = randomBytes(32).toString("hex");
  const tokenBuf = Buffer.from(token);
  let port = 0;
  let last: { saved: number; problems: DecisionProblem[] } | undefined;
  let idle: NodeJS.Timeout | undefined;

  const okToken = (t: string | null): boolean => {
    const b = Buffer.from(t ?? "");
    return b.length === tokenBuf.length && timingSafeEqual(b, tokenBuf);
  };

  const send = (
    res: ServerResponse,
    status: number,
    body: string,
    extra: Record<string, string> = {},
  ) => {
    res.writeHead(status, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
      ...extra,
    });
    res.end(body);
  };
  const plain = (title: string, text: string) =>
    `<!doctype html><meta charset="utf-8"><title>${title}</title><p>${text}</p>`;

  const page = async (): Promise<string> => {
    const report = await readReport(root);
    if (!report) {
      return plain(
        "Ward",
        "No report yet. Run /ward:check first, then reload this page.",
      );
    }
    const decisions = await readDecisions(root);
    const message = last
      ? last.problems.length === 0
        ? `Saved: ${String(last.saved)} decision(s) in .ward/${DECISIONS_FILE}.`
        : `Saved: ${String(last.saved)} decision(s) in .ward/${DECISIONS_FILE}. Not saved: ${last.problems
            .slice(0, 5)
            .map((p) => `${p.check} (${p.problem})`)
            .join(", ")}${last.problems.length > 5 ? " …" : ""}.`
      : undefined;
    last = undefined;
    return renderHtml(report, {
      ...(options.links && { links: options.links }),
      triage: triage(report, decisions),
      review: { action: `/?t=${token}`, ...(message && { message }) },
    });
  };

  const readBody = (req: IncomingMessage): Promise<string> =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(new Error("too large"));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => {
        resolve(Buffer.concat(chunks).toString("utf8"));
      });
      req.on("error", reject);
    });

  const save = async (body: string): Promise<void> => {
    const form = new URLSearchParams(body);
    const input: DecisionInput[] = [];
    for (const [key, value] of form) {
      if (!key.startsWith("d:")) continue;
      const check = key.slice(2);
      if (!["none", "fix", "accept", "skip"].includes(value)) continue;
      input.push({
        check,
        decision: value as DecisionInput["decision"],
        reason: form.get(`r:${check}`) ?? "",
      });
    }
    const report = await readReport(root);
    if (!report) throw new Error("no report");
    const saved = await readDecisions(root);
    const { decisions, problems } = applyDecisions(
      report,
      saved,
      input,
      (options.now ?? (() => new Date().toISOString()))(),
    );
    await writeWardFile(
      root,
      DECISIONS_FILE,
      `${JSON.stringify(decisions, null, 2)}\n`,
    );
    last = { saved: decisions.decisions.length, problems };
  };

  const server: Server = createServer((req, res) => {
    void (async () => {
      resetIdle();
      const host = req.headers.host ?? "";
      if (host !== `127.0.0.1:${String(port)}`) {
        send(res, 421, plain("Ward", "Wrong host."));
        return;
      }
      const url = new URL(req.url ?? "/", `http://${host}`);
      if (url.pathname !== "/" || !okToken(url.searchParams.get("t"))) {
        send(res, 403, plain("Ward", "Open the link Ward gave you."));
        return;
      }
      try {
        if (req.method === "GET") {
          send(res, 200, await page());
        } else if (req.method === "POST") {
          // With no-referrer, Chrome sends `Origin: null` on the page's own
          // form; then the browser's Sec-Fetch-Site must say same-origin.
          const origin = req.headers.origin;
          const sameSite = req.headers["sec-fetch-site"] === "same-origin";
          const okOrigin =
            origin === `http://${host}` ||
            ((origin === undefined || origin === "null") && sameSite);
          if (!okOrigin) {
            send(res, 403, plain("Ward", "Cross-site request refused."));
            return;
          }
          if (
            !(req.headers["content-type"] ?? "").startsWith(
              "application/x-www-form-urlencoded",
            )
          ) {
            send(res, 415, plain("Ward", "Unsupported form."));
            return;
          }
          await save(await readBody(req));
          send(res, 303, "", { Location: `/?t=${token}` });
        } else {
          send(res, 405, plain("Ward", "Method not allowed."), {
            Allow: "GET, POST",
          });
        }
      } catch {
        send(
          res,
          500,
          plain(
            "Ward",
            "Ward couldn't read or save the files in .ward/. See the terminal.",
          ),
        );
      }
    })();
  });

  const close = () =>
    new Promise<void>((resolve) => {
      if (idle) clearTimeout(idle);
      running.delete(root);
      server.close(() => {
        resolve();
      });
      server.closeAllConnections();
    });
  const resetIdle = () => {
    if (idle) clearTimeout(idle);
    idle = setTimeout(() => void close(), options.idleMs ?? IDLE_MS);
    idle.unref();
  };

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve();
    });
  });
  server.unref();
  const addr = server.address();
  port = typeof addr === "object" && addr ? addr.port : 0;
  resetIdle();
  const handle: ReviewServer = {
    root,
    port,
    url: `http://127.0.0.1:${String(port)}/?t=${token}`,
    close,
  };
  running.set(root, handle);
  return handle;
}
