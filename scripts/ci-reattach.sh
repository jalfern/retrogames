#!/bin/bash
# ci-reattach.sh <pr> — recover a PR that has ZERO Actions runs (#7267).
#
# Root cause found in #7267 (2026-12-14): the PRs were DIRTY — they conflicted
# with main (STATE.md-only PRs conflict constantly; every session rewrites it).
# GitHub builds `pull_request` runs against refs/pull/N/merge, and a conflicting
# PR has no merge ref — so NO run is ever created, across opened/reopened/
# synchronize, while clean sibling PRs attach within ~a minute. `static` never
# reports and forge-merge correctly refuses to merge unverified (#3120); as of
# #7267 forge-merge also refuses a dirty PR at once instead of freezing into
# its timeout. The retry that "did not work" (fresh branch + fresh PR) was
# still dirty at birth: the branch was cut from a main whose STATE.md had
# already moved.
#
# Recovery, in cost order:
#   1. DIRTY (the #7267 case): rebase onto origin/main and push. A fresh
#      synchronize on a clean PR attaches a scoped run by itself — no dispatch
#      needed. This script detects the dirty case and says exactly that.
#   2. CLEAN but zero runs (the genuine #3269 dropped-event pattern): ci.yml
#      takes a `pr` input (#7267) — a dispatch at the branch with `-f pr=<n>`
#      scopes the run to the PR's own file list via the API, instead of the
#      old --all fallback (300+ steps). This only works when the BRANCH's
#      ci.yml declares the input (a dispatch runs the workflow version on its
#      ref) — i.e. branches cut after the fix. The dispatched run's check-runs
#      land at the branch tip and answer `static` — but #11226 (2026-12-25,
#      PR #11202): a workflow_dispatch run's verdict NEVER flips the merge
#      gate. Branch protection evaluates the PR's OWN check suite, so the
#      dispatch buys verdict visibility, not mergeability — forge-merge reads
#      it as advisory and refuses to merge on it. The PR's own pull_request
#      run must report: re-push (the synchronize re-fires it) or `gh run
#      rerun <id>` when the PR run exists but was cancelled.
# This script does 1's diagnosis, and 2 when the branch is current — never a
# silent --all run.
set -euo pipefail
n=${1:-}
repo=jalfern/retrogames
FORCE=0
[ "${1:-}" = "--force" ] && { FORCE=1; shift; }
[ "${2:-}" = "--force" ] && FORCE=1
n=${1:-}
[ -n "$n" ] || { echo "usage: ci-reattach.sh <pr-number> [--force dispatch even on a stale branch]"; exit 2; }
case "$n" in ''|*[!0-9]*) echo "pr number must be numeric, got '$n'" >&2; exit 2 ;; esac

info=$(gh api "repos/$repo/pulls/$n" --jq '{state: .state, branch: .head.ref, sha: .head.sha, mergeable: .mergeable}' 2>/dev/null) \
  || { echo "ci-reattach: cannot read PR #$n" >&2; exit 1; }
state=$(echo "$info" | jq -r .state)
branch=$(echo "$info" | jq -r .branch)
sha=$(echo "$info" | jq -r .sha)
mergeable=$(echo "$info" | jq -r .mergeable)
total=$(gh api "repos/$repo/actions/runs?head_sha=$sha&per_page=1" --jq '.total_count' 2>/dev/null || echo '?')
echo "PR #$n ($branch @ ${sha:0:7}, $state, mergeable=$mergeable): $total Actions run(s) at the head sha"
[ "$state" = "open" ] || { echo "ci-reattach: PR is $state — nothing to re-attach"; exit 1; }
if [ "$total" != "?" ] && [ "$total" -gt 0 ]; then
  echo "ci-reattach: runs exist — the event was not dropped; watch with: gh pr checks $n --watch"
  exit 0
fi
if [ "$mergeable" = "false" ]; then
  echo "ci-reattach: PR #$n is DIRTY — it conflicts with main. That is why no run ever" >&2
  echo "ci-reattach: attached (#7267): GitHub cannot build the merge ref for a conflicting" >&2
  echo "ci-reattach: PR, so pull_request events never reach Actions. Recovery: rebase onto" >&2
  echo "ci-reattach: origin/main, push — the fresh synchronize on a clean PR attaches a" >&2
  echo "ci-reattach: scoped run by itself. (STATE.md-only PRs: resolve toward the NEWEST" >&2
  echo "ci-reattach: report on main; an older one may be superseded — ask the author.)" >&2
  exit 1
fi

# Does the BRANCH's ci.yml declare the pr input? A dispatch runs the workflow
# version on its ref, so a stale branch would silently fall back to --all.
has_input=$(gh api "repos/$repo/contents/.github/workflows/ci.yml?ref=$branch" --jq '.content' 2>/dev/null \
  | base64 --decode 2>/dev/null | grep -c "inputs:" || true)
if [ "${has_input:-0}" -lt 1 ] && [ "$FORCE" -ne 1 ]; then
  echo "ci-reattach: $branch's ci.yml predates the pr input (#7267) — a dispatch there" >&2
  echo "ci-reattach: would run the old --all scope (300+ steps). Cheaper recoveries:" >&2
  echo "ci-reattach:   a) push any commit to the branch (synchronize re-fires a scoped run" >&2
  echo "ci-reattach:      when the drop window has passed — siblings are attaching again):" >&2
  echo "ci-reattach:      git commit --allow-empty -m 'ci: re-attach probe (#7267)' && git push" >&2
  echo "ci-reattach:   b) rebase the branch onto origin/main (brings the fixed ci.yml) and" >&2
  echo "ci-reattach:      re-run this script — the dispatch is then scoped (docs-only: <1 min)." >&2
  echo "ci-reattach:      --force dispatches anyway on a stale branch (--all scope)." >&2
  exit 1
fi

gh workflow run ci.yml --repo "$repo" --ref "$branch" -f "pr=$n"
echo "ci-reattach: dispatched ci.yml at $branch with pr=$n — scoped to the PR's file list."
echo "ci-reattach: NOTE (#11226): the dispatch run's static is ADVISORY — forge-merge never merges on it; the gate evaluates the PR's own check suite."
echo "ci-reattach: to unblock the merge the PR's own pull_request run must report: re-push (git commit --allow-empty -m reattach && git push), or gh run rerun <id> if the PR run exists but was cancelled."
echo "ci-reattach: watch with: gh run list --repo $repo --branch $branch --workflow ci.yml --limit 3"
