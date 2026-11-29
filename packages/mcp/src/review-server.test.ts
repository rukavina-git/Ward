import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startReview, type ReviewServer } from "./review-server.js";
import { reviewTool } from "./review-tool.js";
import { writeReportTool } from "./write-report-tool.js";

// Plan 8 step 02: the review page only answers its own token, its own
// host and its own origin, and writes nothing but .ward/decisions.json.

const repo = (p: string) => path.resolve(import.meta.dirname, "../../..", p);
const app = mkdtempSync(path.join(tmpdir(), "ward-review-app-"));
cpSync(repo("fixtures/example-app"), app, {
  recursive: true,
  filter: (s) => !/[/\\]build([/\\]|$)/.test(s),
});
let server: ReviewServer;

beforeAll(async () => {
  mkdirSync(path.join(app, ".ward"), { recursive: true });
  writeFileSync(path.join(app, ".ward/fills.json"), '{"fills":[]}');
  const r = await writeReportTool.handler({ projectRoot: app });
  expect(r.isError).toBeFalsy();
  server = await startReview(app, { now: () => "2026-11-29T10:00:00.000Z" });
});
afterAll(async () => {
  await server.close();
  rmSync(app, { recursive: true, force: true });
});

function call(
  pathAndQuery: string,
  opts: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  } = {},
): Promise<{ status: number; headers: Record<string, unknown>; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "127.0.0.1",
        port: server.port,
        path: pathAndQuery,
        method: opts.method ?? "GET",
        headers: opts.headers,
      },
      (res) => {
        let body = "";
        res.on("data", (c: Buffer) => (body += c.toString()));
        res.on("end", () => {
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body });
        });
      },
    );
    req.on("error", reject);
    if (opts.body !== undefined) req.write(opts.body);
    req.end();
  });
}

const tokenPath = () =>
  new URL(server.url).pathname + new URL(server.url).search;
const origin = () => `http://127.0.0.1:${String(server.port)}`;
const form = (fields: Record<string, string>) => ({
  method: "POST",
  headers: {
    "Content-Type": "application/x-www-form-urlencoded",
    Origin: origin(),
  },
  body: new URLSearchParams(fields).toString(),
});

describe("review server", () => {
  it("listens on 127.0.0.1 and serves the form with a strict CSP", async () => {
    expect(server.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/\?t=[0-9a-f]{64}$/);
    const r = await call(tokenPath());
    expect(r.status).toBe(200);
    expect(r.headers["content-security-policy"]).toContain(
      "default-src 'none'",
    );
    expect(r.headers["content-security-policy"]).toContain(
      "form-action 'self'",
    );
    expect(r.body).toContain('<form method="post"');
    expect(r.body).toContain('name="d:MASTG-TEST-0226"');
  });

  it("refuses a wrong or missing token, a wrong host and other paths", async () => {
    expect((await call("/")).status).toBe(403);
    expect((await call(`/?t=${"0".repeat(64)}`)).status).toBe(403);
    expect((await call(`/x${new URL(server.url).search}`)).status).toBe(403);
    expect(
      (await call(tokenPath(), { headers: { Host: "evil.example:80" } }))
        .status,
    ).toBe(421);
  });

  it("refuses a cross-site POST", async () => {
    const r = await call(tokenPath(), {
      ...form({ "d:MASTG-TEST-0226": "fix" }),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Origin: "https://evil.example",
      },
    });
    expect(r.status).toBe(403);
    const nullCross = await call(tokenPath(), {
      ...form({ "d:MASTG-TEST-0226": "fix" }),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Origin: "null",
        "Sec-Fetch-Site": "cross-site",
      },
    });
    expect(nullCross.status).toBe(403);
  });

  it("accepts its own form when the browser sends Origin: null", async () => {
    const r = await call(tokenPath(), {
      ...form({ "d:MASTG-TEST-0216": "skip" }),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Origin: "null",
        "Sec-Fetch-Site": "same-origin",
      },
    });
    expect(r.status).toBe(303);
  });

  it("saves decisions, reports what it couldn't save, and shows them", async () => {
    const r = await call(
      tokenPath(),
      form({
        "d:MASTG-TEST-0226": "fix",
        "r:MASTG-TEST-0226": "",
        "d:MASTG-TEST-0262": "accept",
        "r:MASTG-TEST-0262": "",
      }),
    );
    expect(r.status).toBe(303);
    const saved = JSON.parse(
      readFileSync(path.join(app, ".ward/decisions.json"), "utf8"),
    ) as { decisions: { check: string; decision: string }[] };
    expect(saved.decisions.map((d) => [d.check, d.decision])).toEqual([
      ["MASTG-TEST-0216", "skip"],
      ["MASTG-TEST-0226", "fix"],
    ]);
    const page = await call(tokenPath());
    expect(page.body).toContain(
      "Not saved: MASTG-TEST-0262 (accept needs a reason)",
    );
    expect(page.body).toMatch(/value="fix" checked/);
  });

  it("the review tool returns the running server's URL; the .gitignore keeps decisions", async () => {
    const r = await reviewTool.handler({ projectRoot: app });
    expect((r.structuredContent as { url: string }).url).toBe(server.url);
    expect(readFileSync(path.join(app, ".ward/.gitignore"), "utf8")).toBe(
      "*\n!.gitignore\n!decisions.json\n",
    );
  });

  it("a rerun of the check shows the saved decisions in the summary", async () => {
    const r = await writeReportTool.handler({ projectRoot: app });
    const summary = (r.structuredContent as { summary: string }).summary;
    expect(summary).toMatch(/Decided: +1 to fix · 0 accepted · 1 skipped/);
    expect(readFileSync(path.join(app, ".ward/report.html"), "utf8")).toContain(
      '<p class="dec dec-fix"><b>To fix</b>',
    );
  });
});
