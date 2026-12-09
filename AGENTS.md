# AGENTS.md

Sitecore Changelog Reels: a static, mobile-first, reels-style viewer for the
official Sitecore changelog. See `README.md` for the product overview.

## Layout

- `docs/`: the site, served as is by GitHub Pages (no build step).
  `index.html`, `styles.css`, `app.js`, plus the data it loads:
  `changelog.json` (items with AI summaries) and `meta.json` (`lastUpdated`:
  when the changelog data last changed; `aiCalls`: OpenAI calls that run made).
  `app.js` reads `meta.json` separately, without blocking the changelog, and
  shows `lastUpdated` as "Updated <date>" in the desktop sidebar; the line
  stays hidden if the file or date is missing or invalid. `sw.js` serves
  `changelog.json` and `meta.json` network-first and everything else
  cache-first.
- `scripts/rss-to-json.js`: fetches the Sitecore changelog RSS feed from
  `doc.sitecore.com`, summarizes new items with OpenAI, and writes
  `docs/changelog.json` and `docs/meta.json`. Needs network and
  `OPENAI_API_KEY`.
- `scripts/changelog-key.js`: side-effect-free helpers that match changelog
  entries across `developers.sitecore.com` and `doc.sitecore.com` by their
  changelog path, preferring the `doc.sitecore.com` entry. It also normalizes
  links (`normalizeLink`: resolves object links, collapses `//`, strips `%0a`)
  and cleans and dedupes entry lists (`cleanEntries`); `rss-to-json.js` uses
  both before matching and storing. `changelogChanged` compares the old and
  new `changelog.json` text; the script writes `changelog.json` and
  `meta.json` only when it returns true. Safe to import offline.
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
python3 -m http.server <port> --directory docs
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

### On Windows

The factory runs natively under Git for Windows, with Claude Code using Git
Bash:

- `python3` must resolve to a real Python 3.10+, not the Microsoft Store stub.
  Either turn off the `python3.exe` App execution alias and add a `python3`
  copy, or put a shim on PATH, e.g. `~/bin/python3` containing
  `#!/bin/sh` and `exec python "$@"`.
- `factory/bin/*` rerun themselves in Python's UTF-8 mode, lock with `msvcrt`
  instead of `fcntl`, and run `checks.sh` with Git Bash rather than
  `C:\Windows\System32\bash.exe` (the WSL launcher).
- Stop a dev server by port with `netstat -ano | grep LISTENING | grep ":<port> "`
  and `taskkill //PID <pid> //F`.
