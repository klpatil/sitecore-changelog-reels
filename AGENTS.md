# AGENTS.md

Sitecore Changelog Reels: a static, mobile-first, reels-style viewer for the
official Sitecore changelog. See `README.md` for the product overview.

## Layout

- `docs/`: the site, served as is by GitHub Pages (no build step).
  `index.html`, `styles.css`, `app.js`, plus the data it loads:
  `changelog.json` (items with AI summaries) and `meta.json` (last update).
- `scripts/rss-to-json.js`: fetches the Sitecore RSS feed, summarizes new items
  with OpenAI, and writes `docs/changelog.json` and `docs/meta.json`. Needs
  network and `OPENAI_API_KEY`.
- `.github/workflows/update-changelog.yml`: runs that script every 12 hours and
  commits the result to `main`.

## Setup

```bash
npm ci
```

No env files are needed for the site. Only `scripts/rss-to-json.js` needs
`OPENAI_API_KEY`; don't run it in a job, because it calls a paid API and
rewrites published data.

## Dev server

The site is static. Serve `docs/` on any port:

```bash
python -m http.server <port> --directory docs
```

Then open `http://localhost:<port>/`. (`npx live-server docs --port=<port>
--no-browser` also works.)

## Validation

Run `bash factory/checks.sh`. It installs dependencies, runs `node --check` on
every file in `scripts/` and `docs/`, and parses every JSON file in `docs/`.
The project has no lint, typecheck, unit tests or build.

## Software factory

`/factory run` builds every open GitHub issue labeled `factory` through
intake → spec → build → gate → review → approve, one PR per issue. State is in
`factory/jobs/` (gitignored); `factory/bin/job` is its only writer. Checks:
`factory/checks.sh`. Dashboard: `cd factory && python3 -m http.server`, then
open http://localhost:8000/dashboard.html.

Each job works in its own git worktree, a full checkout of the repo at
`.worktrees/<job-id>` (gitignored). A tool run from the repo root that doesn't
read `.gitignore` sees those copies too; exclude `.worktrees/` in its config.
