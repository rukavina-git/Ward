# Release: npm and the site

Steps only Karlo can do (accounts, DNS). Everything else is in the repo.

## npm: @rukavina-git/ward

The package is `plugin/` (the bundled server, the index, the skills).
`.github/workflows/publish.yml` stages it when a tag `vX.Y.Z` is
pushed, using npm trusted publishing (no token stored anywhere). A staged
version goes live only after Karlo approves it on npmjs.com with 2FA, so
a hijacked workflow or GitHub account can't publish on its own.

One-time setup (done 2026-11-29):

1. The scope is the npm username `rukavina-git` (`@rukavina` was taken).
   2FA is on: npm refuses to publish without it.
2. First publish by hand, because trusted publishing is set on an
   existing package's settings page:
   ```
   npm login
   cd plugin && npm publish --access public --provenance=false
   ```
   (`publishConfig` asks for provenance, which only works in CI.)
3. npmjs.com → the package → Settings → Trusted publisher → GitHub
   Actions: owner `rukavina-git`, repository `Ward`, workflow
   `publish.yml`, environment `npm`. Allowed actions: neither box
   ticked (stage only).
4. GitHub → repo Settings → Environments → new environment `npm`.
5. Optional: package Settings → "Require two-factor authentication and
   disallow tokens".

Each release after that:

1. Bump the version in `packages/mcp/src/version.ts`,
   `plugin/.claude-plugin/plugin.json`, `plugin/package.json` and
   `.claude-plugin/marketplace.json` (a test fails if they differ), then
   `npm run plugin:build`.
2. Merge develop into main through a PR with green CI.
3. On main: `git tag vX.Y.Z && git push origin vX.Y.Z`.
4. When the workflow is green, approve the staged version on npmjs.com.

## Site: ward.rukavina.app on Vercel

`vercel.json` holds the build (`npm run site:build`, output `site/dist`)
and the security headers. Vercel reads Node 26 from `engines` in the
root `package.json`. The build runs Ward on the example app, so it
downloads OSV data once per build.

1. vercel.com → Add New → Project → import `rukavina-git/Ward`.
   Framework preset: Other. Leave build settings empty (vercel.json
   sets them). Production branch: `main`.
2. Project → Settings → Domains → add `ward.rukavina.app`. Vercel shows
   the DNS record (a CNAME to `cname.vercel-dns.com` for a subdomain).
   Add it at your DNS provider for rukavina.app.
3. Check after the first deploy: the landing page, `/demo/`, `/search/`
   (type a query), `/sample-report/`, and the response headers
   (`curl -sI https://ward.rukavina.app | grep -i content-security`).

Preview deployments for develop are fine to keep; they get their own
vercel.app URLs.
