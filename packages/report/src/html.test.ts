import { describe, expect, it } from "vitest";
import { esc, renderHtml } from "./html.js";
import { finalize } from "./rollup.js";
import { REPORT_SCHEMA, type Check, type Report } from "./schema.js";

// Plan 8 step 01: the HTML report shows text from the checked app and the
// agent. None of it may become markup, a script, a link or an attribute.

const HOSTILE = `<script>alert(1)</script><img src=x onerror=alert(2)>"' ‮evil`;

const row = (id: string, extra: Partial<Check> = {}): Check => ({
  id,
  kind: "test",
  title: `test ${id}`,
  status: "active",
  maswe: [],
  verdict: null,
  by: null,
  reason: null,
  evidence: [],
  filesInspected: [],
  ...extra,
});

function report(): Report {
  return finalize({
    schema: REPORT_SCHEMA,
    notice: "n",
    scope: { groups: ["MASVS-STORAGE"], profile: null, variant: "release" },
    stamps: { wardVersion: "0.15.2", mastg: null, osvDate: null },
    analyzers: [
      { name: "manifest", filesInspected: [HOSTILE], limits: [HOSTILE] },
    ],
    controls: [
      {
        id: "MASVS-STORAGE-2",
        title: "storage",
        verdict: null,
        checks: [
          row("T-OPEN"),
          row("T-A", {
            verdict: "FAIL",
            by: "analyzer",
            analyzer: "manifest",
            reason: HOSTILE,
            evidence: [
              {
                file: `${HOSTILE}.xml`,
                line: 3,
                detail: HOSTILE,
                quote: HOSTILE,
              },
            ],
          }),
          row("T-B", {
            verdict: "FAIL",
            by: "analyzer",
            analyzer: "manifest",
            reason: "same line",
            evidence: [{ file: `${HOSTILE}.xml`, line: 3, detail: "d" }],
          }),
        ],
      },
    ],
    gaps: { outOfScope: [] },
  });
}

describe("renderHtml", () => {
  it("escapes every app string: no tag, attribute or bidi mark gets through", () => {
    const html = renderHtml(report());
    expect(html).not.toMatch(/<(script|img)\b/i);
    expect(html).not.toMatch(/<[^>]*\sonerror=/i);
    expect(html).not.toContain("‮");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("has a strict CSP and no script or outside resource", () => {
    const html = renderHtml(report());
    expect(html).toContain(
      `content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"`,
    );
    expect(html).not.toMatch(/<(script|link|img|iframe|object)\b|@import/i);
  });

  it("links only https URLs from Ward's index", () => {
    const html = renderHtml(report(), {
      links: new Map([
        ["T-A", "https://github.com/OWASP/mastg/blob/v2.0.0/x.md"],
        ["T-B", "javascript:alert(1)"],
      ]),
    });
    expect(html).toContain(
      '<a href="https://github.com/OWASP/mastg/blob/v2.0.0/x.md" rel="noopener noreferrer">T-A</a>',
    );
    expect(html).not.toContain("javascript:");
    expect((html.match(/<a /g) ?? []).length).toBeGreaterThan(0);
    expect(html).not.toMatch(/href="(?!https:)/);
  });

  it("groups FAILs by finding and shows open checks as to review", () => {
    const html = renderHtml(report());
    expect(html).toMatch(/Fix first <span class="count">1<\/span>/);
    expect(html).toContain('<span class="pill v-review">To review</span>');
    expect(html).toContain("NO FINDING means Ward found nothing");
  });

  it("review mode: one form to its own action, fields escaped, form-action self", () => {
    const html = renderHtml(report(), {
      review: { action: "/?t=abc", message: HOSTILE },
      triage: [],
    });
    expect(html).toContain('<form method="post" action="/?t=abc">');
    expect(html).toContain("form-action 'self'");
    expect(html).not.toMatch(/<(script|img)\b/i);
    expect(renderHtml(report())).toContain("form-action 'none'");
  });

  it("esc replaces control characters and escapes quotes", () => {
    expect(esc(`a"b'c\u0007`)).toBe("a&quot;b&#39;c�");
  });
});
