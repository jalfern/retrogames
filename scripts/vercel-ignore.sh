#!/bin/bash
# Vercel "Ignored Build Step" (vercel.json ignoreCommand). Exit 0 = SKIP the
# build, exit 1 = BUILD. Vercel bills build CPU-minutes and stores every
# deployment; in Dec 2026 the forge was making ~610 builds a day (~$165/month).
#
#   1. Previews are skipped. No lane reads a preview URL: lanes test on their
#      own dev ports and in CI. Only production (main) builds.
#   2. A commit to main that touches nothing the site is built from (STATE
#      close-outs, forge scripts, docs, CI config) is skipped: the live site
#      would be byte-for-byte the same.
#
# The skip list is deliberately narrow: any path NOT on it builds, so a new
# top-level file can never be silently left out of production.
# Test: VERCEL_ENV=production scripts/vercel-ignore.sh <rev>; echo $?
REV=${1:-HEAD}
if [ "$VERCEL_ENV" != "production" ]; then
    echo "skip: not a production build (VERCEL_ENV=${VERCEL_ENV:-unset})"; exit 0
fi
if ! git rev-parse -q --verify "$REV^" >/dev/null 2>&1; then
    echo "build: no parent commit to compare against"; exit 1
fi
SITE=$(git diff --name-only "$REV^" "$REV" | grep -vE '^(STATE\.md|AGENTS\.md|CLAUDE\.md|GEMINI\.md|README\.md|docs/|scripts/|\.github/)' | head -5)
if [ -z "$SITE" ]; then
    echo "skip: only STATE/docs/scripts/CI changed"; exit 0
fi
echo "build: site files changed:"; echo "$SITE"; exit 1
