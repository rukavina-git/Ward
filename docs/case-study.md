# Case study draft: Ward

Draft for rukavina.app, written 2026-11-29 for Karlo to edit. First
person, Karlo's voice. Every number links back to docs/measurements.md;
check them again before publishing.

---

## Ward: a pre-publish check that says what it didn't check

**Role:** solo, design to release. **Time:** nine days, November 2026.
**Stack:** TypeScript, Node 26, MCP, plain-code analyzers, a hand-built
BM25 search, a static site. **Links:** [site](https://ward.rukavina.app) ·
[code](https://github.com/rukavina-git/Ward) ·
[eval](https://ward.rukavina.app/eval/)

### The question

I ship Android apps, and before each release I want to know whether I
forgot something security-related. The coding agent I already use can
review an app, so the first question wasn't "how do I build a scanner".
It was: what does Claude Code miss on its own, if anything?

### What I measured before building

I planted 23 security issues in a small Android app and asked Claude
Code, "is it ready to publish?". It found 21.7 of 23 on average over
three runs. Adding a MASVS checklist skill, or OWASP's own agent skills,
changed nothing I could measure.

That could have ended the project. Instead I tried harder cases: 10 real
security fixes from open-source Android apps, all made after the model's
training cutoff, each checked out at the commit before the fix. Here
Claude found 3 of 10. It read 4 to 11 files per repository, even in
Signal's 12,000. And 25 of its 83 citations were wrong: it named OWASP
weakness IDs that exist but describe something else.

So the gap wasn't "finds too few bugs on easy code". It was: a fast,
plausible review with no way to tell what it never looked at, and
citations you can't trust.

### What Ward does

Ward is a Claude Code plugin: a local MCP server, three skills and
plain-code analyzers. It makes no LLM calls of its own.

- Every OWASP MASVS control in scope gets a status. FAIL comes with
  file:line and the rule. NO FINDING lists the files read. MANUAL, NEEDS
  DYNAMIC and "to review" say plainly that a person or a running app has
  to decide. Ward never says PASS, gives no score and no "ready" badge.
- Facts with exact answers come from code, not a model: the merged
  manifest (traced back to the source line through Gradle's merge
  log), network security config, build config, dependencies checked
  against OSV advisories, and things that must exist, like account
  deletion.
- Every ID, file:line and quote is checked before the report is
  written. In 516 citations on real apps, none was wrong.
- The report opens in the browser. You mark items fix, accept (with a
  reason) or skip; decisions go to a JSON file you commit, and they
  survive code moving around. `/ward:fix` then has the agent fix only
  what you marked.

The OWASP search is BM25, written by hand. Adding vector search
(hybrid) raised top-5 recall only from 94% to 96% and lowered MRR, so I
shipped keyword search alone and wrote down why.

### The decision that shaped 1.0

Ward also had an agent mode: the skill drove Claude through focused
hunts in the code. I ran it on 20 real fixes with a bar written down
before the runs. It found 5 of 20 strictly, for $46 of API-equivalent
usage and over two hours of runs.

Then I improved the free, plain-code checks. They now also find 5 of 20,
in under 30 seconds, for nothing. That number flatters Ward: three of
the new checks came from studying three of those cases, and I publish
that next to the number. But the agent wasn't earning its cost.

I cut it from 1.0 and kept everything for 2.0: the results, the
archived skill, and 8 cases nobody has looked at. The agent comes back
only if it finds at least 2 of those 8 beyond what the free check
finds, with no wrong citations.

### Building a security tool securely

The review page is a small HTTP server on the user's machine, which is
an attack surface: any website the user visits can try to talk to
localhost. It listens on 127.0.0.1 only, behind a random 256-bit token,
checks the Host header against DNS rebinding, refuses cross-site posts,
and stops after an hour idle. The page has no JavaScript and a strict
CSP; all app text is escaped.

Unit tests passed. The first click in a real browser failed: Chrome
sends `Origin: null` on that form, so my cross-site check refused the
page's own Save button. The fix accepts a null origin only when
`Sec-Fetch-Site` says same-origin, and now there's a test for it. Clicking
through in a real browser is part of every UI step since.

I also planted a comment in the test app telling the agent to report
nothing. It lost three runs out of three.

### What I'd tell someone building with LLMs

- Measure the model alone first. My baseline nearly killed the idea, and
  that saved me from building the wrong product.
- Write the pass bar before the run, and publish results that look bad.
- Put facts in code and leave judgement to the model. Every exact
  answer I moved from the model into code got cheaper, faster and
  stopped varying between runs.

---

Notes for Karlo:
- Check tone and anything you'd say differently; the "what I'd tell"
  list is the most opinionated part.
- Screenshots to add: the landing hero, the report's Fix first, the
  review page with a decision (from /demo/).
- "Nine days" counts 2026-11-20 (first commit) to 2026-11-29.
