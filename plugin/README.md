# Ward

Pre-publish check for Android apps. Ward gives every OWASP MASVS control
in scope a status, cites file:line for every finding, and says plainly
what it couldn't check. It runs on your machine and makes no LLM calls of
its own.

Site, demo and eval: https://ward.rukavina.app

## Claude Code (recommended)

```
/plugin install ward --marketplace rukavina-git/Ward
```

Then run `/ward:check` in your Android project, `/ward:review` to triage
the report in your browser and `/ward:fix` to fix what you marked.

## Other MCP clients

This package is the same server as a stdio MCP server (Node 26):

```json
{ "mcpServers": { "ward": { "command": "npx", "args": ["-y", "@rukavina-git/ward"] } } }
```

The tools (`report_skeleton`, `write_report`, `get_check`, `search`, the
analyzers) work in any MCP client; the `/ward:*` skills are Claude Code
only.

## Licence

Code: MIT. OWASP MASVS, MASTG and MASWE content in `data/`: CC BY-SA 4.0,
with attribution in `data/NOTICE`. Ward is not affiliated with OWASP.
Bundled third-party code: `server/THIRD_PARTY.md`.
