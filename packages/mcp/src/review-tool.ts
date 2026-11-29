import type { CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { projectInput } from "./app-tool.js";
import { knowledgeBase } from "./knowledge.js";
import { resolveRoot } from "./project-path.js";
import { startReview } from "./review-server.js";
import { readReport } from "./ward-dir.js";
import { sourceLinks } from "./write-report-tool.js";

/** Fixed text: nothing from the report or the app goes into it. */
export const REVIEW_NOTICE =
  "Ward's review page runs on this machine only (127.0.0.1, random token in the URL). Give the user the URL as it is; it is the only way in. Decisions are saved to .ward/decisions.json when the user presses Save. The page stops after an hour without use.";

export const reviewInput = projectInput.pick({ projectRoot: true });
export type ReviewInput = z.input<typeof reviewInput>;

export const reviewTool = {
  name: "review",
  config: {
    title: "Ward review page",
    description:
      "Open the last Ward report (OWASP MASVS check, .ward/report.json from write_report) as a local web page where the user marks each open item fix, accept (with a reason) or skip. Starts a small server on 127.0.0.1 with a random token, or returns the one already running for this project, and returns its URL. Decisions go to .ward/decisions.json (meant to be committed); later checks show which items are new or changed since.",
    inputSchema: reviewInput,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  handler: async (input: ReviewInput): Promise<CallToolResult> => {
    const { projectRoot } = reviewInput.parse(input);
    const r = await resolveRoot(projectRoot);
    if ("error" in r) return error(r.error);
    let report;
    try {
      report = await readReport(r.root);
    } catch (e) {
      return error((e as Error).message);
    }
    if (!report) {
      return error("No .ward/report.json yet: run /ward:check first.");
    }
    const server = await startReview(r.root, {
      links: sourceLinks(report, knowledgeBase()),
    });
    const out = { notice: REVIEW_NOTICE, url: server.url };
    return {
      content: [{ type: "text", text: JSON.stringify(out) }],
      structuredContent: out,
    };
  },
};

function error(message: string): CallToolResult {
  const out = { notice: REVIEW_NOTICE, error: message };
  return {
    content: [{ type: "text", text: JSON.stringify(out) }],
    structuredContent: out,
    isError: true,
  };
}
