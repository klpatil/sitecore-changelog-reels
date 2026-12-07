#!/usr/bin/env bash
# The repo's checks. Exit 0 only when the branch is fit to review.
#
# The gate runs this script from the main checkout with the job's worktree as
# the working directory. Keep it fast, deterministic and non-interactive: no
# watch modes, no prompts, nothing that rewrites files.
#
# This project has no lint, typecheck, test or build scripts: it is a static
# site in docs/ plus a Node script (scripts/rss-to-json.js) that needs network
# and OPENAI_API_KEY, so it is never run here. The checks are:
#   1. install dependencies from the lockfile
#   2. syntax-check every JavaScript file the project owns
#   3. parse every JSON data file the site serves
set -euo pipefail

npm ci --prefer-offline --no-audit --no-fund

echo "--- syntax check"
for f in scripts/*.js docs/*.js; do
  [ -e "$f" ] || continue
  node --check "$f"
  echo "ok  $f"
done

echo "--- JSON check"
for f in docs/*.json; do
  [ -e "$f" ] || continue
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$f"
  echo "ok  $f"
done

echo "--- all checks passed"
